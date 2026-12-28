import { useEffect, useRef, useState } from 'react';
import { Transformer } from 'markmap-lib';
import { Markmap } from 'markmap-view';
import {
  ChevronsDownUp,
  ChevronsUpDown,
  Download,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface MindMapViewProps {
  markdown: string;
  repoName: string;
}

// Restrained warm-editorial branch palette against matte obsidian canvas
const BRANCH_COLORS = [
  '#d97757', // muted terracotta clay
  '#e6e1d3', // warm parchment
  '#8ca08e', // muted sage
  '#96a9ba', // dusty slate blue
  '#c9b08a', // warm sand
  '#b5a7a0', // taupe stone
];

const transformer = new Transformer();

type MindMapNode = ReturnType<typeof transformer.transform>['root'];

function setFoldRecursive(node: MindMapNode, fold: number, depth = 0, keepRootOpen = true): void {
  const shouldFold = keepRootOpen && depth === 0 ? 0 : fold;
  node.payload = { ...(node.payload ?? {}), fold: shouldFold };
  if (node.children) {
    for (const child of node.children) {
      setFoldRecursive(child, fold, depth + 1, keepRootOpen);
    }
  }
}

export default function MindMapView({ markdown, repoName }: MindMapViewProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const markmapRef = useRef<Markmap | null>(null);
  const rootNodeRef = useRef<MindMapNode | null>(null);
  const [allExpanded, setAllExpanded] = useState(true);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    if (markmapRef.current) {
      markmapRef.current.destroy();
      markmapRef.current = null;
    }
    while (svgEl.firstChild) {
      svgEl.removeChild(svgEl.firstChild);
    }

    const { root } = transformer.transform(markdown || `# ${repoName}`);
    rootNodeRef.current = root;
    setAllExpanded(true);

    const mm = Markmap.create(
      svgEl,
      {
        autoFit: true,
        duration: 280,
        maxWidth: 300,
        paddingX: 16,
        spacingHorizontal: 92,
        spacingVertical: 10,
        initialExpandLevel: 4,
        color: (node) => {
          const depth = node.state?.depth ?? 0;
          if (depth === 0) return '#d97757';
          const pathIndex = node.state?.path
            ? Number(node.state.path.split('.')[1] ?? 0)
            : 0;
          return BRANCH_COLORS[Math.abs(pathIndex) % BRANCH_COLORS.length];
        },
      },
      root
    );

    markmapRef.current = mm;

    const fitTimer = window.setTimeout(() => {
      mm.fit();
    }, 80);

    const observer = new ResizeObserver(() => {
      if (svgEl.clientWidth > 0 && svgEl.clientHeight > 0) {
        mm.fit();
      }
    });
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(fitTimer);
      observer.disconnect();
      mm.destroy();
      markmapRef.current = null;
    };
  }, [markdown, repoName]);

  const handleFit = () => {
    markmapRef.current?.fit();
  };

  const handleZoomIn = () => {
    void markmapRef.current?.rescale(1.25);
  };

  const handleZoomOut = () => {
    void markmapRef.current?.rescale(0.8);
  };

  const handleToggleExpand = () => {
    const mm = markmapRef.current;
    const root = rootNodeRef.current;
    if (!mm || !root) return;

    const nextExpanded = !allExpanded;
    setFoldRecursive(root, nextExpanded ? 0 : 1, 0, true);
    void mm.setData(root).then(() => mm.fit());
    setAllExpanded(nextExpanded);
  };

  const handleDownloadSvg = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const cloned = svgEl.cloneNode(true) as SVGSVGElement;
    const rect = svgEl.getBoundingClientRect();
    const width = Math.max(Math.round(rect.width), 1200);
    const height = Math.max(Math.round(rect.height), 700);

    cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    cloned.setAttribute('width', String(width));
    cloned.setAttribute('height', String(height));

    const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    styleEl.textContent = `
      .markmap-foreign { color: #f3f1ea; font-family: "Inter", -apple-system, BlinkMacSystemFont, sans-serif; font-size: 13px; line-height: 1.45; }
      .markmap-foreign strong { color: #ffffff; font-weight: 600; }
      .markmap-foreign code { background: #1c1b19; color: #e6c79c; border: 1px solid #35332f; border-radius: 5px; padding: 1px 5px; font-family: monospace; font-size: 11.5px; }
      .markmap-node > circle { fill: #0b0b0a; stroke-width: 2; }
      .markmap-link { fill: none; opacity: 0.9; }
    `;
    cloned.insertBefore(styleEl, cloned.firstChild);

    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('width', '100%');
    bgRect.setAttribute('height', '100%');
    bgRect.setAttribute('fill', '#0b0b0a');
    cloned.insertBefore(bgRect, cloned.firstChild);

    const serialized = new XMLSerializer().serializeToString(cloned);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${repoName.replace(/[^a-zA-Z0-9_-]/g, '-')}-mindmap.svg`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[#e4e1d7] bg-[#f3f1ea]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e1d7] bg-[#f3f1ea] px-5 py-3">
        <div className="flex items-center gap-2 text-xs text-[#6c6a61]">
          <span className="inline-flex h-4 items-center rounded-full bg-[#e7e4db] px-1.5 text-[9px] font-bold leading-none text-[#141413]">
            •••
          </span>
          <span>Scroll to zoom</span>
          <span className="text-[#c5c1b5]">·</span>
          <span>Drag to pan</span>
          <span className="text-[#c5c1b5]">·</span>
          <span>Click node to toggle</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleExpand}
            title={allExpanded ? 'Collapse branches' : 'Expand all branches'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#dbd7cc] bg-[#faf9f5] px-3 py-1.5 text-xs font-medium text-[#141413] transition hover:bg-[#e7e4db]"
          >
            {allExpanded ? (
              <>
                <ChevronsDownUp className="h-3.5 w-3.5 text-[#6c6a61]" />
                <span>Collapse</span>
              </>
            ) : (
              <>
                <ChevronsUpDown className="h-3.5 w-3.5 text-[#6c6a61]" />
                <span>Expand All</span>
              </>
            )}
          </button>

          <div className="flex items-center overflow-hidden rounded-lg border border-[#dbd7cc] bg-[#faf9f5]">
            <button
              type="button"
              onClick={handleZoomOut}
              title="Zoom Out"
              aria-label="Zoom Out"
              className="border-r border-[#e4e1d7] p-1.5 text-[#141413] transition hover:bg-[#e7e4db]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFit}
              title="Fit to Screen"
              className="inline-flex items-center gap-1.5 border-r border-[#e4e1d7] px-2.5 py-1.5 text-xs font-medium text-[#141413] transition hover:bg-[#e7e4db]"
            >
              <Maximize2 className="h-3 w-3 text-[#6c6a61]" />
              <span>Fit</span>
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              title="Zoom In"
              aria-label="Zoom In"
              className="p-1.5 text-[#141413] transition hover:bg-[#e7e4db]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadSvg}
            title="Download SVG"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#e7e4db] px-3 py-1.5 text-xs font-medium text-[#141413] transition hover:bg-[#dcd8cd]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download SVG</span>
          </button>
        </div>
      </div>

      {/* Matte Obsidian Diagram Canvas */}
      <div
        ref={containerRef}
        className="wise-mindmap relative h-[640px] w-full overflow-hidden bg-[#0b0b0a]"
      >
        <svg
          ref={svgRef}
          className="h-full w-full"
          aria-label="Interactive repository mind map"
        />
      </div>
    </div>
  );
}
