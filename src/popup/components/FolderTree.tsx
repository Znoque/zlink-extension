import { useMemo, useState, type DragEvent } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  GripVertical,
  Search,
} from 'lucide-react';
import type { LinkResponse } from '../../shared/types';

interface TreeNode {
  name: string;
  fullPath: string;
  children: TreeNode[];
  links: LinkResponse[];
  totalCount: number;
}

interface FolderTreeProps {
  links: LinkResponse[];
  expandedFolders: string[];
  onToggleFolder: (path: string) => void;
  renderLinkRow: (link: LinkResponse, options?: { compact?: boolean }) => React.ReactNode;
  onMoveLink: (linkId: string, targetCategory: string | undefined) => Promise<void>;
  onMoveCategory: (sourceCategory: string, targetParentCategory?: string) => Promise<void>;
}

function buildTree(links: LinkResponse[]): {
  roots: TreeNode[];
  uncategorized: LinkResponse[];
} {
  const rootMap = new Map<string, TreeNode>();
  const uncategorized: LinkResponse[] = [];

  for (const link of links) {
    const segments = (link.category ?? '')
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);

    if (segments.length === 0) {
      uncategorized.push(link);
      continue;
    }

    let currentMap = rootMap;
    let currentPath = '';
    let targetNode: TreeNode | null = null;

    for (const seg of segments) {
      currentPath = currentPath ? `${currentPath}/${seg}` : seg;
      const key = seg.toLowerCase();
      let node = currentMap.get(key);
      if (!node) {
        node = {
          name: seg,
          fullPath: currentPath,
          children: [],
          links: [],
          totalCount: 0,
        };
        currentMap.set(key, node);
      }
      node.totalCount += 1;
      targetNode = node;

      const childMap = new Map<string, TreeNode>();
      for (const ch of node.children) {
        childMap.set(ch.name.toLowerCase(), ch);
      }
      (node as TreeNode & { _childMap?: Map<string, TreeNode> })._childMap ??= childMap;
      currentMap = (node as TreeNode & { _childMap: Map<string, TreeNode> })._childMap;
    }

    if (targetNode) {
      targetNode.links.push(link);
    }
  }

  function finalize(map: Map<string, TreeNode>): TreeNode[] {
    const nodes = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
    for (const n of nodes) {
      const childMap = (n as TreeNode & { _childMap?: Map<string, TreeNode> })._childMap;
      if (childMap) {
        n.children = finalize(childMap);
      }
    }
    return nodes;
  }

  return { roots: finalize(rootMap), uncategorized };
}

export function FolderTree({
  links,
  expandedFolders,
  onToggleFolder,
  renderLinkRow,
  onMoveLink,
  onMoveCategory,
}: FolderTreeProps) {
  const { roots, uncategorized } = useMemo(() => buildTree(links), [links]);
  const expanded = useMemo(() => new Set(expandedFolders), [expandedFolders]);
  const [dragOverPath, setDragOverPath] = useState<string | null>(null);
  const [draggingFolder, setDraggingFolder] = useState<string | null>(null);
  const [folderQuery, setFolderQuery] = useState('');

  const filteredRoots = useMemo(() => {
    const q = folderQuery.trim().toLowerCase();
    if (!q) return roots;

    function filterNode(node: TreeNode): TreeNode | null {
      const matchedChildren = node.children
        .map(filterNode)
        .filter((n): n is TreeNode => n !== null);
      const selfMatches = node.name.toLowerCase().includes(q);
      if (selfMatches || matchedChildren.length > 0) {
        return {
          ...node,
          children: selfMatches ? node.children : matchedChildren,
        };
      }
      return null;
    }

    return roots.map(filterNode).filter((n): n is TreeNode => n !== null);
  }, [roots, folderQuery]);

  function toggle(path: string) {
    onToggleFolder(path);
  }

  function handleDragOver(e: DragEvent, targetPath: string) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverPath !== targetPath) {
      setDragOverPath(targetPath);
    }
  }

  function handleDropOnFolder(e: DragEvent, targetCategory: string | undefined) {
    e.preventDefault();
    setDragOverPath(null);

    const linkId = e.dataTransfer.getData('text/zlink-id');
    if (linkId) {
      void onMoveLink(linkId, targetCategory);
      return;
    }

    const sourceCategory = e.dataTransfer.getData('text/zlink-folder');
    if (sourceCategory && targetCategory !== undefined) {
      if (
        targetCategory === sourceCategory ||
        targetCategory.startsWith(`${sourceCategory}/`)
      ) {
        return;
      }
      void onMoveCategory(sourceCategory, targetCategory);
    }
  }

  function renderNode(node: TreeNode, depth = 0) {
    const isOpen = folderQuery.trim()
      ? node.children.length > 0 || expanded.has(node.fullPath)
      : expanded.has(node.fullPath);
    const isOver = dragOverPath === node.fullPath;

    return (
      <div key={node.fullPath} className="flex flex-col gap-1">
        <button
          type="button"
          draggable
          onDragStart={(e) => {
            e.stopPropagation();
            e.dataTransfer.setData('text/zlink-folder', node.fullPath);
            e.dataTransfer.effectAllowed = 'move';
            setDraggingFolder(node.fullPath);
          }}
          onDragEnd={() => {
            setDraggingFolder(null);
            setDragOverPath(null);
          }}
          onClick={() => toggle(node.fullPath)}
          onDragOver={(e) => handleDragOver(e, node.fullPath)}
          onDragLeave={() => setDragOverPath((p) => (p === node.fullPath ? null : p))}
          onDrop={(e) => handleDropOnFolder(e, node.fullPath)}
          style={{ paddingLeft: `${8 + depth * 14}px` }}
          className={`zp-card zp-border zp-hover flex items-center justify-between rounded-lg border py-2 pr-3 text-left transition cursor-pointer ${
            isOver ? 'border-indigo-500 ring-2 ring-indigo-500/40' : ''
          }`}
        >
          <span className="zp-text-primary flex min-w-0 items-center gap-1.5 text-xs font-medium">
            {isOpen ? (
              <ChevronDown className="zp-text-muted h-3.5 w-3.5 shrink-0" />
            ) : (
              <ChevronRight className="zp-text-muted h-3.5 w-3.5 shrink-0" />
            )}
            {isOpen ? (
              <FolderOpen className="zp-accent-text h-4 w-4 shrink-0" />
            ) : (
              <Folder className="zp-accent-text h-4 w-4 shrink-0" />
            )}
            <span className="truncate">{node.name}</span>
          </span>
          <span className="zp-text-muted ml-2 shrink-0 text-[11px]">{node.totalCount}</span>
        </button>

        {isOpen && (
          <div className="zp-border ml-3 flex flex-col gap-1 border-l pl-2">
            {node.children.map((child) => renderNode(child, depth + 1))}
            {node.links.map((link) => (
              <div
                key={link.id}
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  e.dataTransfer.setData('text/zlink-id', link.id);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                className="flex items-center gap-1"
              >
                <GripVertical className="zp-text-muted h-3.5 w-3.5 shrink-0 cursor-grab opacity-50" />
                <div className="min-w-0 flex-1">{renderLinkRow(link)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const uncatKey = '__uncategorized__';
  const rootDropKey = '__root_drop__';
  const isUncatOpen = expanded.has(uncatKey);
  const isUncatOver = dragOverPath === uncatKey;
  const isRootOver = dragOverPath === rootDropKey;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between px-1">
        <span className="zp-text-muted text-[10px] font-semibold uppercase tracking-wider">
          Árvore de Pastas ({filteredRoots.length})
        </span>
        <span className="zp-text-muted text-[10px]">Arraste links ou pastas</span>
      </div>

      <div className="zp-card zp-border flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5">
        <Search className="zp-text-muted h-3.5 w-3.5 shrink-0" />
        <input
          type="search"
          value={folderQuery}
          onChange={(e) => setFolderQuery(e.target.value)}
          placeholder="Filtrar pastas..."
          className="zp-text-primary w-full bg-transparent text-xs outline-none"
        />
      </div>

      {draggingFolder && draggingFolder.includes('/') && (
        <div
          onDragOver={(e) => handleDragOver(e, rootDropKey)}
          onDragLeave={() => setDragOverPath((p) => (p === rootDropKey ? null : p))}
          onDrop={(e) => {
            e.preventDefault();
            setDragOverPath(null);
            const sourceCategory = e.dataTransfer.getData('text/zlink-folder');
            setDraggingFolder(null);
            if (sourceCategory) {
              void onMoveCategory(sourceCategory, undefined);
            }
          }}
          className={`rounded-lg border border-dashed px-3 py-2 text-center text-[11px] font-medium transition ${
            isRootOver
              ? 'zp-accent-soft zp-accent-text border-indigo-500'
              : 'zp-border zp-text-muted'
          }`}
        >
          Solte aqui para mover pasta para a raiz
        </div>
      )}

      {filteredRoots.length === 0 && folderQuery.trim() ? (
        <p className="zp-text-muted py-6 text-center text-xs">
          Nenhuma pasta encontrada.
        </p>
      ) : (
        filteredRoots.map((root) => renderNode(root, 0))
      )}

      {uncategorized.length > 0 && (
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => toggle(uncatKey)}
            onDragOver={(e) => handleDragOver(e, uncatKey)}
            onDragLeave={() => setDragOverPath((p) => (p === uncatKey ? null : p))}
            onDrop={(e) => handleDropOnFolder(e, undefined)}
            className={`zp-card zp-border zp-hover flex items-center justify-between rounded-lg border px-2 py-2 pr-3 text-left transition cursor-pointer ${
              isUncatOver ? 'border-indigo-500 ring-2 ring-indigo-500/40' : ''
            }`}
          >
            <span className="zp-text-muted flex items-center gap-1.5 text-xs font-medium">
              {isUncatOpen ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
              )}
              <Folder className="h-4 w-4 shrink-0" />
              <span>Sem pasta</span>
            </span>
            <span className="zp-text-muted text-[11px]">{uncategorized.length}</span>
          </button>

          {isUncatOpen && (
            <div className="zp-border ml-3 flex flex-col gap-1 border-l pl-2">
              {uncategorized.map((link) => (
                <div
                  key={link.id}
                  draggable
                  onDragStart={(e) => {
                    e.stopPropagation();
                    e.dataTransfer.setData('text/zlink-id', link.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  className="flex items-center gap-1"
                >
                  <GripVertical className="zp-text-muted h-3.5 w-3.5 shrink-0 cursor-grab opacity-50" />
                  <div className="min-w-0 flex-1">{renderLinkRow(link)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
