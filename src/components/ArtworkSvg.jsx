import { useId } from 'react'
import { imagePlacement } from '../utils/transform.js'
import { svgPath, tileLabelPoint } from '../utils/geometry.js'
import { sheetAssemblyLabels } from '../utils/sheetLabels.js'

export default function ArtworkSvg({ source, panel, transform, layout, settings, tile, grid = false, onTile, className = '' }) {
  const id = useId().replaceAll(':', '')
  const placement = source ? imagePlacement(source, panel, transform) : null
  const p = placement
  const paper = tile ? { width: layout.paperWidth, height: layout.paperHeight } : panel
  const shiftX = tile ? settings.margin - tile.x : 0, shiftY = tile ? settings.margin - tile.y : 0
  const textSize = Math.max(9, Math.min(panel.width / 24, 28))
  const m = settings?.margin || 0
  return <svg className={`artwork-svg ${className}`} viewBox={`0 0 ${paper.width} ${paper.height}`} role="img" aria-label={tile ? `Folha ${tile.number}, linha ${tile.row + 1}, coluna ${tile.column + 1}` : 'Prévia do painel e divisão das folhas'}>
    <defs><clipPath id={`${id}-shape`}><path d={svgPath(panel)} /></clipPath><clipPath id={`${id}-paper`}><rect x={m} y={m} width={layout?.width || paper.width} height={layout?.height || paper.height} /></clipPath></defs>
    {tile && <rect width={paper.width} height={paper.height} fill="white" />}
    <g clipPath={tile ? `url(#${id}-paper)` : undefined}>
      <g transform={`translate(${shiftX} ${shiftY})`}>
        <g clipPath={`url(#${id}-shape)`}>
          <rect width={panel.width} height={panel.height} fill={panel.background} />
          {source && <image href={source.url} width={source.width} height={source.height} preserveAspectRatio="none"
            transform={`matrix(${p.a} ${p.b} ${p.c} ${p.d} ${p.x - p.a * source.width / 2 - p.c * source.height / 2} ${p.y - p.b * source.width / 2 - p.d * source.height / 2})`} />}
          {grid && layout?.tiles.map((t) => {
            const label = tileLabelPoint(panel, t)
            return <g key={t.number} role="button" tabIndex={0} aria-label={`Ver folha ${t.number}`} onClick={() => onTile(t)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTile(t) } }} className="preview-tile">
            {settings.overlap > 0 && t.column > 0 && <rect x={t.x} y={t.y} width={settings.overlap} height={t.height} fill="#a184d1" opacity="0.3" />}
            {settings.overlap > 0 && t.row > 0 && <rect x={t.x} y={t.y} width={t.width} height={settings.overlap} fill="#a184d1" opacity="0.3" />}
            <rect x={t.x} y={t.y} width={t.width} height={t.height} fill="transparent" stroke="#796493" strokeWidth={panel.width / 550} strokeDasharray={`${panel.width / 90} ${panel.width / 140}`} />
            <rect x={label.x - textSize * 0.9} y={label.y - textSize * 0.75} width={textSize * 1.8} height={textSize * 1.5} rx={textSize / 3} fill="white" opacity="0.92" />
            <text x={label.x} y={label.y + textSize * 0.32} textAnchor="middle" fontSize={textSize} fontFamily="Arial, sans-serif" fill="#594173">{t.number}</text>
          </g>})}
        </g>
        {(settings?.outline || !tile) && <path d={svgPath(panel)} fill="none" stroke="#9786a5" strokeWidth={tile ? 0.2 : panel.width / 650} />}
      </g>
    </g>
    {tile && settings.cropMarks && m >= 1 && [m, paper.width - m].flatMap((x) => [m, paper.height - m].map((y) => {
      const gap = Math.min(0.6, m / 4), length = Math.max(0.1, m - gap - 0.25), dx = x === m ? -1 : 1, dy = y === m ? -1 : 1
      return <path key={`${x}-${y}`} d={`M${x + dx * gap},${y}h${dx * length}M${x},${y + dy * gap}v${dy * length}`} stroke="#666" strokeWidth="0.1" />
    }))}
    {tile && sheetAssemblyLabels(tile, layout, settings).map((label) => <text key={label.edge} className="assembly-label" transform={`translate(${label.x} ${label.y}) rotate(${label.rotation})`} x={0} y={label.fontSize * 0.35} textAnchor="middle" fontSize={label.fontSize} fontFamily="Helvetica, Arial, sans-serif" fill="#595266">{label.text}</text>)}
    {tile && settings.numbers && m >= 1 && <text x={m + 3} y={paper.height - m * 0.25} fontSize={Math.min(7 / (72 / 25.4), m * 0.65)} fill="#666">{tile.number} | L{tile.row + 1} C{tile.column + 1}</text>}
  </svg>
}
