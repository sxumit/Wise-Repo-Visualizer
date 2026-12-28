import { useEffect, useState } from 'react';
import mermaid from 'mermaid';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface FlowchartViewProps {
  code: string;
  repoName: string;
}

mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  securityLevel: 'strict',
  suppressErrorRendering: true,
  fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
  flowchart: {
    curve: 'basis',
    htmlLabels: true,
    padding: 18,
    nodeSpacing: 48,
    rankSpacing: 56,
  },
  themeVariables: {
    background: '#0b0b0a',
    mainBkg: '#1b1b18',
    nodeBorder: '#8f8a7e',
    primaryColor: '#1b1b18',
    primaryTextColor: '#faf9f5',
    primaryBorderColor: '#8f8a7e',
    secondaryColor: '#161614',
    secondaryTextColor: '#faf9f5',
    secondaryBorderColor: '#5c5951',
    tertiaryColor: '#141412',
    tertiaryTextColor: '#faf9f5',
    tertiaryBorderColor: '#34322e',
    lineColor: '#d4cfc3',
    edgeLabelBackground: '#0b0b0a',
    clusterBkg: '#141412',
    clusterBorder: '#34322e',
    titleColor: '#c7c2b6',
    fontSize: '13px',
  },
});

let renderCounter = 0;

export default function FlowchartView({ code, repoName }: FlowchartViewProps) {
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showSource, setShowSource] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let active = true;
    const renderId = `wise-arch-${Date.now()}-${++renderCounter}`;

    async function renderDiagram() {
      setError(null);
      setSvg('');
      setZoom(1);

      const trimmed = (code || '').trim();
      if (!trimmed) {
        if (active) setError('No architecture diagram definition was returned.');
        return;
      }

      try {
        const result = await mermaid.render(renderId, trimmed);
        if (active) {
          setSvg(result.svg);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to parse Mermaid diagram syntax.';
        if (active) {
          setError(message);
        }
      } finally {
        const stray = document.getElementById(`d${renderId}`);
        stray?.remove();
      }
    }

    void renderDiagram();
    return () => {
      active = false;
    };
  }, [code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadSvg = () => {
    if (!svg) return;
    const withBg = svg.replace(
      /(<svg\b[^>]*>)/i,
      '$1<rect width="100%" height="100%" fill="#0b0b0a"/>'
    );
    const blob = new Blob([withBg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${repoName.replace(/[^a-zA-Z0-9_-]/g, '-')}-architecture-diagram.svg`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-[#e4e1d7] bg-[#f3f1ea]">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e1d7] px-5 py-3">
          <div className="flex items-center gap-2 text-xs text-[#6c6a61]">
            <span className="inline-flex h-4 items-center rounded-full bg-[#e7e4db] px-1.5 text-[9px] font-bold leading-none text-[#141413]">
              •••
            </span>
            <span>System Architecture Diagram (Mermaid)</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!error && svg && (
              <div className="flex items-center overflow-hidden rounded-lg border border-[#dbd7cc] bg-[#faf9f5]">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                  title="Zoom Out"
                  aria-label="Zoom Out"
                  className="border-r border-[#e4e1d7] p-1.5 text-[#141413] transition hover:bg-[#e7e4db]"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[46px] border-r border-[#e4e1d7] px-1.5 text-center font-mono text-[11px] text-[#141413]">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                  title="Zoom In"
                  aria-label="Zoom In"
                  className="border-r border-[#e4e1d7] p-1.5 text-[#141413] transition hover:bg-[#e7e4db]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  title="Reset Zoom"
                  aria-label="Reset Zoom"
                  className="p-1.5 text-[#141413] transition hover:bg-[#e7e4db]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowSource((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dbd7cc] bg-[#faf9f5] px-3 py-1.5 text-xs font-medium text-[#141413] transition hover:bg-[#e7e4db]"
            >
              <Code2 className="h-3.5 w-3.5 text-[#6c6a61]" />
              <span>{showSource ? 'Hide Code' : 'View Code'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dbd7cc] bg-[#faf9f5] px-3 py-1.5 text-xs font-medium text-[#141413] transition hover:bg-[#e7e4db]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#141413]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#6c6a61]" />
                  <span>Copy Diagram Code</span>
                </>
              )}
            </button>

            {!error && svg && (
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#e7e4db] px-3 py-1.5 text-xs font-medium text-[#141413] transition hover:bg-[#dcd8cd]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download SVG</span>
              </button>
            )}
          </div>
        </div>

        {/* Diagram Canvas or Fallback */}
        {error ? (
          <div className="bg-[#faf9f5] p-6">
            <div className="mb-4 flex items-start gap-3 rounded-xl border border-[#d9c3a3] bg-[#f7efe3] p-4">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9c6125]" />
              <div>
                <h3 className="text-sm font-semibold text-[#141413]">
                  Could not render architecture diagram automatically
                </h3>
                <p className="mt-1 text-xs text-[#4d4c47]">
                  The generated Mermaid definition encountered a parser error. Copy the raw diagram
                  code below to inspect or render it manually.
                </p>
                <p className="mt-2 font-mono text-[11px] text-[#7c4d1e]">{error}</p>
              </div>
            </div>
            <pre className="max-h-[420px] overflow-auto rounded-xl border border-[#e4e1d7] bg-[#0b0b0a] p-4 font-mono text-xs leading-relaxed text-[#f3f1ea]">
              <code>{code}</code>
            </pre>
          </div>
        ) : (
          <div className="min-h-[540px] w-full overflow-auto bg-[#0b0b0a] p-8">
            {svg ? (
              <div className="flex min-h-[470px] items-center justify-center">
                <div
                  className="wise-mermaid origin-center transition-transform duration-150"
                  style={{ transform: `scale(${zoom})` }}
                  // SVG is generated locally by Mermaid with securityLevel: 'strict'
                  dangerouslySetInnerHTML={{ __html: svg }}
                />
              </div>
            ) : (
              <div className="flex min-h-[470px] items-center justify-center font-mono text-xs text-[#9c988c]">
                Rendering architecture diagram...
              </div>
            )}
          </div>
        )}
      </div>

      {/* Collapsible raw Mermaid source */}
      {!error && showSource && (
        <div className="overflow-hidden rounded-2xl border border-[#e4e1d7] bg-[#0b0b0a]">
          <div className="flex items-center justify-between border-b border-[#e4e1d7] bg-[#f3f1ea] px-5 py-2.5 font-mono text-xs text-[#6c6a61]">
            <span>architecture-diagram.mmd</span>
            <span>{code.split('\n').length} lines</span>
          </div>
          <pre className="max-h-[320px] overflow-auto p-5 font-mono text-xs leading-relaxed text-[#f3f1ea]">
            <code>{code}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
