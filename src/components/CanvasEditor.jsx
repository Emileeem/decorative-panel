import { useEffect, useRef, useState } from 'react'
import { Stage, Layer, Group, Image as KonvaImage, Shape } from 'react-konva'
import Konva from 'konva'
import { traceShape } from '../utils/geometry.js'
import { imagePlacement } from '../utils/transform.js'
import Icon from './Icon.jsx'

const clampZoom = (zoom) => Math.max(0.1, Math.min(5, zoom))
// Keep multi-touch move events flowing while a single-finger drag is active.
Konva.hitOnDragEnabled = true
export default function CanvasEditor({ source, panel, transform, onChange, onImport, disabled }) {
  const container = useRef(null), imageRef = useRef(null), pinch = useRef(null)
  const [width, setWidth] = useState(600)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [])
  const height = Math.max(350, Math.min(560, width * 0.81))
  const scale = Math.min((width - 80) / panel.width, (height - 80) / panel.height)
  const ox = (width - panel.width * scale) / 2, oy = (height - panel.height * scale) / 2
  const placement = source ? imagePlacement(source, panel, transform) : null
  const point = (clientX, clientY) => {
    const rect = container.current.getBoundingClientRect()
    return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale }
  }
  function touchMove(event) {
    const touches = event.evt.touches
    if (disabled || !source || touches.length !== 2) return
    event.evt.preventDefault()
    imageRef.current?.stopDrag()
    const [a, b] = touches
    const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
    const mid = point((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
    if (pinch.current && distance > 0) {
      const zoom = clampZoom(transform.zoom * distance / pinch.current.distance)
      const ratio = zoom / transform.zoom
      onChange({ zoom,
        x: (mid.x + (placement.x - pinch.current.mid.x) * ratio) / panel.width,
        y: (mid.y + (placement.y - pinch.current.mid.y) * ratio) / panel.height })
    }
    pinch.current = { distance, mid }
  }
  return <div ref={container} className="canvas-container" style={{ minHeight: height }}>
    <Stage width={width} height={height} onTouchMove={touchMove} onTouchEnd={() => { pinch.current = null }} onTouchCancel={() => { pinch.current = null }}
      onWheel={(event) => {
        event.evt.preventDefault()
        if (!source || disabled) return
        const pointer = event.target.getStage().getPointerPosition()
        const x = (pointer.x - ox) / scale, y = (pointer.y - oy) / scale
        const zoom = clampZoom(transform.zoom * (event.evt.deltaY > 0 ? 0.95 : 1.05)), ratio = zoom / transform.zoom
        onChange({ zoom, x: (x + (placement.x - x) * ratio) / panel.width, y: (y + (placement.y - y) * ratio) / panel.height })
      }}>
      <Layer>
        <Group x={ox} y={oy} scaleX={scale} scaleY={scale}>
          <Shape sceneFunc={(ctx, shape) => { traceShape(ctx, panel); ctx.fillStrokeShape(shape) }} fill={panel.background} shadowColor="#30253f" shadowBlur={22 / scale} shadowOpacity={0.09} shadowOffsetY={7 / scale} listening={false} />
          <Group clipFunc={(ctx) => traceShape(ctx, panel)}>
            {source && <KonvaImage ref={imageRef} image={source.image} width={source.width} height={source.height} x={placement.x} y={placement.y}
              offsetX={source.width / 2} offsetY={source.height / 2} rotation={transform.rotation}
              scaleX={placement.scale * (transform.flipX ? -1 : 1)} scaleY={placement.scale * (transform.flipY ? -1 : 1)}
              draggable={!disabled} onDragMove={(e) => { if (!pinch.current) onChange({ x: e.target.x() / panel.width, y: e.target.y() / panel.height }) }}
              onMouseEnter={() => { container.current.style.cursor = 'grab' }} onMouseLeave={() => { container.current.style.cursor = '' }} />}
          </Group>
          <Shape sceneFunc={(ctx, shape) => { traceShape(ctx, panel); ctx.strokeShape(shape) }} stroke="#c8bed2" strokeWidth={1 / scale} listening={false} />
        </Group>
      </Layer>
    </Stage>
    {!source && <button className="empty-canvas" onClick={onImport}><span><Icon name="image" size={36} /></span><strong>Sua arte ganha<br />forma aqui.</strong><p>Escolha uma imagem para começar</p></button>}
    <span className="canvas-dimension horizontal">{panel.width / 10} cm</span>
    <span className="canvas-dimension vertical">{panel.height / 10} cm</span>
    {source && <span className="canvas-hint"><Icon name="move" size={14} />Arraste para enquadrar · use dois dedos para ampliar</span>}
  </div>
}
