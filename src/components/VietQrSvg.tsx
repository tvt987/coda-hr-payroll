import { useMemo } from 'react';
import QRCode from 'qrcode';

interface VietQrSvgProps {
  payload: string;
  size?: number;
}

/**
 * Renders a genuine scannable NAPAS 247 / EMVCo MBBank VietQR payload directly as crisp inline SVG <rect>
 * elements with zero external network image requests and pure declarative React DOM rendering.
 */
export function VietQrSvg({ payload, size = 216 }: VietQrSvgProps) {
  const matrix = useMemo(() => {
    const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const cells: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < count; y++) {
      for (let x = 0; x < count; x++) {
        if (qr.modules.get(y, x)) {
          cells.push({ x, y });
        }
      }
    }
    return { count, cells };
  }, [payload]);

  const quietZone = 3;
  const viewBoxSize = matrix.count + quietZone * 2;

  return (
    <div className="inline-flex flex-col items-center rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200">
      <div className="mb-2 flex w-full items-center justify-between gap-2 px-1">
        <span className="text-[10px] font-extrabold tracking-wider text-blue-800 uppercase">
          MBBANK · 970422
        </span>
        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-blue-700">
          VietQR · NAPAS 247
        </span>
      </div>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        role="img"
        aria-label="MBBank VietQR Payment Code 970422 0325456574"
        shapeRendering="crispEdges"
      >
        <rect x="0" y="0" width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
        {matrix.cells.map((cell) => (
          <rect
            key={`${cell.x}-${cell.y}`}
            x={cell.x + quietZone}
            y={cell.y + quietZone}
            width="1"
            height="1"
            fill="#0f172a"
          />
        ))}
      </svg>
    </div>
  );
}
