import type { ReactNode } from 'react';
import { Link, type NavigateFunction } from 'react-router-dom';
import { toolPath, type ToolDef } from '../data/tools';
import { useSettings } from '../store/settings';

/** Link to a tool. The map tools are separate pages, so they need a full page load. */
export function ToolLink({ tool, className, children }: { tool: ToolDef; className?: string; children: ReactNode }) {
  const push = useSettings((s) => s.pushRecent);
  return tool.href?.endsWith('/') ? <a href={tool.href} onClick={() => push(tool.id)} className={className}>{children}</a> : <Link to={toolPath(tool)} onClick={() => tool.href && push(tool.id)} className={className}>{children}</Link>;
}
export function openTool(nav: NavigateFunction, tool: ToolDef) {
  if (tool.href) useSettings.getState().pushRecent(tool.id);
  if (tool.href?.endsWith('/')) window.location.assign(tool.href); else nav(toolPath(tool));
}
