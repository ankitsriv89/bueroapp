'use client';

import { useEffect, useRef, useCallback, useState } from 'react';

interface Node {
  id: string;
  name: string;
  cadre?: string;
  designation?: string;
  state?: string;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
}

interface Edge {
  source: string | Node;
  target: string | Node;
  type: string;
  strength: number;
  description?: string;
}

interface GraphData {
  nodes: Node[];
  edges: Edge[];
}

const CADRE_COLORS: Record<string, string> = {
  IAS: '#4c6ef5',
  IPS: '#e03131',
  IRS: '#2f9e44',
  Judge: '#f08c00',
  Politician: '#9c36b5',
  default: '#868e96',
};

const REL_COLORS: Record<string, string> = {
  co_accused: '#e03131',
  family: '#f08c00',
  business_partner: '#2f9e44',
  posted_together: '#4c6ef5',
  superior_subordinate: '#9c36b5',
  transferred_by: '#1098ad',
  mentioned_together: '#868e96',
};

export default function NetworkGraph({
  data,
  onNodeClick,
  width = 800,
  height = 600,
}: {
  data: GraphData;
  onNodeClick?: (node: Node) => void;
  width?: number;
  height?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hoveredNode, setHoveredNode] = useState<Node | null>(null);
  const nodesRef = useRef<Node[]>([]);
  const edgesRef = useRef<Edge[]>([]);
  const animRef = useRef<number>(0);

  // Simple force simulation
  useEffect(() => {
    if (!data.nodes.length) return;

    // Initialize positions
    const nodes = data.nodes.map((n, i) => ({
      ...n,
      x: width / 2 + (Math.random() - 0.5) * 300,
      y: height / 2 + (Math.random() - 0.5) * 300,
      vx: 0,
      vy: 0,
    }));
    const edges = data.edges.map(e => ({ ...e }));

    nodesRef.current = nodes;
    edgesRef.current = edges;

    const nodeMap = new Map(nodes.map(n => [n.id, n]));

    function simulate() {
      const nodes = nodesRef.current;
      // Repulsion between all nodes
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[j].x! - nodes[i].x!;
          const dy = nodes[j].y! - nodes[i].y!;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const force = 800 / (dist * dist);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          nodes[i].vx! -= fx;
          nodes[i].vy! -= fy;
          nodes[j].vx! += fx;
          nodes[j].vy! += fy;
        }
      }

      // Attraction along edges
      for (const edge of edgesRef.current) {
        const srcId = typeof edge.source === 'string' ? edge.source : edge.source.id;
        const tgtId = typeof edge.target === 'string' ? edge.target : edge.target.id;
        const src = nodeMap.get(srcId);
        const tgt = nodeMap.get(tgtId);
        if (!src || !tgt) continue;
        const dx = tgt.x! - src.x!;
        const dy = tgt.y! - src.y!;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const force = (dist - 120) * 0.01;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        src.vx! += fx;
        src.vy! += fy;
        tgt.vx! -= fx;
        tgt.vy! -= fy;
      }

      // Center gravity
      for (const node of nodes) {
        node.vx! += (width / 2 - node.x!) * 0.001;
        node.vy! += (height / 2 - node.y!) * 0.001;
        // Apply velocity with damping
        node.vx! *= 0.9;
        node.vy! *= 0.9;
        node.x! += node.vx!;
        node.y! += node.vy!;
        // Keep in bounds
        node.x = Math.max(40, Math.min(width - 40, node.x!));
        node.y = Math.max(40, Math.min(height - 40, node.y!));
      }
    }

    function draw() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, width, height);

      // Draw edges
      for (const edge of edgesRef.current) {
        const srcId = typeof edge.source === 'string' ? edge.source : edge.source.id;
        const tgtId = typeof edge.target === 'string' ? edge.target : edge.target.id;
        const src = nodeMap.get(srcId);
        const tgt = nodeMap.get(tgtId);
        if (!src || !tgt) continue;

        ctx.beginPath();
        ctx.moveTo(src.x!, src.y!);
        ctx.lineTo(tgt.x!, tgt.y!);
        ctx.strokeStyle = REL_COLORS[edge.type] || REL_COLORS.mentioned_together;
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = Math.max(1, edge.strength * 0.5);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Edge label
        const mx = (src.x! + tgt.x!) / 2;
        const my = (src.y! + tgt.y!) / 2;
        ctx.fillStyle = '#64748b';
        ctx.font = '9px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(edge.type.replace(/_/g, ' '), mx, my - 4);
      }

      // Draw nodes
      for (const node of nodesRef.current) {
        const isHovered = hoveredNode?.id === node.id;
        const radius = isHovered ? 14 : 10;
        const color = CADRE_COLORS[node.cadre || 'default'] || CADRE_COLORS.default;

        // Glow
        if (isHovered) {
          ctx.beginPath();
          ctx.arc(node.x!, node.y!, radius + 6, 0, Math.PI * 2);
          ctx.fillStyle = color + '30';
          ctx.fill();
        }

        // Circle
        ctx.beginPath();
        ctx.arc(node.x!, node.y!, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = '#1a2035';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Label
        ctx.fillStyle = '#e2e8f0';
        ctx.font = isHovered ? 'bold 12px system-ui' : '11px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(node.name, node.x!, node.y! + radius + 14);

        if (isHovered && node.designation) {
          ctx.fillStyle = '#94a3b8';
          ctx.font = '10px system-ui';
          ctx.fillText(node.designation, node.x!, node.y! + radius + 26);
        }
      }
    }

    function loop() {
      simulate();
      draw();
      animRef.current = requestAnimationFrame(loop);
    }

    loop();

    return () => cancelAnimationFrame(animRef.current);
  }, [data, width, height, hoveredNode]);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const found = nodesRef.current.find(n => {
      const dx = n.x! - mx;
      const dy = n.y! - my;
      return dx * dx + dy * dy < 200;
    });
    setHoveredNode(found || null);
    canvas.style.cursor = found ? 'pointer' : 'default';
  }, []);

  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (hoveredNode && onNodeClick) {
      onNodeClick(hoveredNode);
    }
  }, [hoveredNode, onNodeClick]);

  return (
    <div className="graph-container relative">
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        onMouseMove={handleMouseMove}
        onClick={handleClick}
        className="bg-[#0d1117] rounded-lg border border-gray-800"
      />
      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-[#1a2035]/90 rounded-lg p-3 text-xs space-y-1">
        <div className="font-semibold text-gray-300 mb-2">Cadre</div>
        {Object.entries(CADRE_COLORS).filter(([k]) => k !== 'default').map(([cadre, color]) => (
          <div key={cadre} className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
            <span className="text-gray-400">{cadre}</span>
          </div>
        ))}
        <div className="font-semibold text-gray-300 mt-3 mb-2">Connections</div>
        {Object.entries(REL_COLORS).filter(([k]) => k !== 'mentioned_together').map(([type, color]) => (
          <div key={type} className="flex items-center gap-2">
            <div className="w-4 h-0.5" style={{ backgroundColor: color }} />
            <span className="text-gray-400">{type.replace(/_/g, ' ')}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
