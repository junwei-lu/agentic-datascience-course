/**
 * FsPanel — the Field Terminal's project-tree pane. Renders the DERIVED fs
 * (fs_initial folded with applied fs_effects) so badges update live as
 * steps complete ("+2.9M rows", "hooks", "rename map", "new").
 */
import type { FsView } from './registry';

interface TreeNode {
  name: string;
  children: Map<string, TreeNode>;
  file?: FsView;
}

function buildTree(fs: FsView[]): TreeNode {
  const root: TreeNode = { name: '', children: new Map() };
  for (const f of fs) {
    let node = root;
    const parts = f.path.split('/');
    parts.forEach((part, i) => {
      let child = node.children.get(part);
      if (!child) {
        child = { name: part, children: new Map() };
        node.children.set(part, child);
      }
      if (i === parts.length - 1) child.file = f;
      node = child;
    });
  }
  return root;
}

function sortedChildren(node: TreeNode): TreeNode[] {
  return [...node.children.values()].sort((a, b) => {
    const aDir = a.children.size > 0 ? 0 : 1;
    const bDir = b.children.size > 0 ? 0 : 1;
    return aDir - bDir || a.name.localeCompare(b.name);
  });
}

function Branch({ node }: { node: TreeNode }) {
  const kids = sortedChildren(node);
  return (
    <ul className="ft-fs-list">
      {kids.map((child) => {
        const isDir = child.children.size > 0;
        return (
          <li key={child.name} className={isDir ? 'ft-fs-dir' : 'ft-fs-file'}>
            <span className="ft-fs-name" title={child.file?.note}>
              {child.name}
              {isDir ? '/' : ''}
            </span>
            {child.file?.badge && <span className="ft-fs-badge">{child.file.badge}</span>}
            {isDir && <Branch node={child} />}
          </li>
        );
      })}
    </ul>
  );
}

export default function FsPanel({ fs }: { fs: FsView[] }) {
  // tabIndex 0: .ft-fs is overflow-y:auto, so the scroll region must be
  // keyboard-reachable (axe scrollable-region-focusable). It already has an
  // accessible name via aria-label.
  return (
    <aside className="ft-fs" aria-label="Project files (simulated)" tabIndex={0}>
      <h3 className="ft-fs-title">Project tree</h3>
      <Branch node={buildTree(fs)} />
    </aside>
  );
}
