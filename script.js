const canvas = document.getElementById('graph-canvas');
const ctx = canvas.getContext('2d');

// Configuration
const NUM_NODES = 30;
const CONNECTION_RADIUS = 250;
let ANIMATION_SPEED = 500;

// State
let nodes = [];
let edges = [];
let mstEdges = [];
let visited = new Set();
let isRunning = false;
let animationId = null;

// Colors
const COLORS = {
    bg: '#050505',
    nodeUnvisited: '#30363d',
    nodeVisited: '#00ff9d', // Neon Green
    nodeCurrent: '#00ccff', // Neon Blue
    edgeDefault: '#333',
    edgeCandidate: '#ffaa00', // Orange
    edgeMST: '#00ff9d',
    edgeCurrent: '#ff00ff', // Pink
    text: '#fff'
};

// Classes
class Node {
    constructor(id, x, y) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.radius = 8;
    }

    draw(type = 'unvisited') {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        
        if (type === 'visited') {
            ctx.fillStyle = COLORS.nodeVisited;
            ctx.shadowBlur = 15;
            ctx.shadowColor = COLORS.nodeVisited;
        } else if (type === 'current') {
            ctx.fillStyle = COLORS.nodeCurrent;
            ctx.shadowBlur = 20;
            ctx.shadowColor = COLORS.nodeCurrent;
        } else {
            ctx.fillStyle = COLORS.nodeUnvisited;
            ctx.shadowBlur = 0;
        }
        
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.shadowBlur = 0; // Reset

        // Draw ID
        ctx.fillStyle = '#fff';
        ctx.font = '10px Roboto Mono';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        // ctx.fillText(this.id, this.x, this.y - 15);
    }
}

class Edge {
    constructor(u, v, weight) {
        this.u = u;
        this.v = v;
        this.weight = weight;
    }

    draw(type = 'default') {
        ctx.beginPath();
        ctx.moveTo(this.u.x, this.u.y);
        ctx.lineTo(this.v.x, this.v.y);

        if (type === 'mst') {
            ctx.strokeStyle = COLORS.edgeMST;
            ctx.lineWidth = 3;
            ctx.shadowBlur = 10;
            ctx.shadowColor = COLORS.edgeMST;
        } else if (type === 'current') {
            ctx.strokeStyle = COLORS.edgeCurrent;
            ctx.lineWidth = 4;
            ctx.shadowBlur = 15;
            ctx.shadowColor = COLORS.edgeCurrent;
        } else if (type === 'candidate') {
            ctx.strokeStyle = COLORS.edgeCandidate;
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
        } else {
            ctx.strokeStyle = COLORS.edgeDefault;
            ctx.lineWidth = 1;
            ctx.shadowBlur = 0;
        }

        ctx.stroke();
        ctx.setLineDash([]); // Reset
        ctx.shadowBlur = 0;

        // Draw Weight
        if (type !== 'default') {
            const midX = (this.u.x + this.v.x) / 2;
            const midY = (this.u.y + this.v.y) / 2;
            
            ctx.fillStyle = '#000';
            ctx.fillRect(midX - 10, midY - 8, 20, 16);
            
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 12px Roboto Mono';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(this.weight, midX, midY);
        }
    }
}

// Helper Functions
function resizeCanvas() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
    if (nodes.length > 0) drawGraph();
}

function generateGraph() {
    nodes = [];
    edges = [];
    mstEdges = [];
    visited.clear();
    
    const width = canvas.width;
    const height = canvas.height;
    const padding = 50;

    // Generate Nodes
    for (let i = 0; i < NUM_NODES; i++) {
        let x, y, tooClose;
        do {
            x = Math.random() * (width - 2 * padding) + padding;
            y = Math.random() * (height - 2 * padding) + padding;
            tooClose = nodes.some(n => Math.hypot(n.x - x, n.y - y) < 40);
        } while (tooClose);
        nodes.push(new Node(i, x, y));
    }

    // Generate Edges (Connect nearby nodes)
    for (let i = 0; i < NUM_NODES; i++) {
        for (let j = i + 1; j < NUM_NODES; j++) {
            const dist = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
            if (dist < CONNECTION_RADIUS) {
                const weight = Math.floor(dist / 5) + Math.floor(Math.random() * 10);
                edges.push(new Edge(nodes[i], nodes[j], weight));
            }
        }
    }
    
    // Ensure connectivity (simple check: connect components if needed - skipped for simplicity, assuming dense enough)
    
    updateUI('IDLE', 0, 0);
    drawGraph();
}

function drawGraph(currentEdge = null, candidates = []) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw all background edges
    edges.forEach(e => e.draw('default'));

    // Draw candidates
    candidates.forEach(e => e.draw('candidate'));

    // Draw MST edges
    mstEdges.forEach(e => e.draw('mst'));

    // Draw current edge
    if (currentEdge) currentEdge.draw('current');

    // Draw nodes
    nodes.forEach(n => {
        if (visited.has(n.id)) n.draw('visited');
        else n.draw('unvisited');
    });
    
    // Highlight current nodes
    if (currentEdge) {
        currentEdge.u.draw('current');
        currentEdge.v.draw('current');
    }
}

function updateUI(status, visitedCount, cost) {
    document.getElementById('status-text').textContent = status;
    document.getElementById('visited-count').textContent = `${visitedCount} / ${NUM_NODES}`;
    document.getElementById('mst-cost').textContent = cost;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Prim's Algorithm
async function runPrims() {
    if (isRunning) return;
    isRunning = true;
    document.getElementById('btn-generate').disabled = true;
    document.getElementById('btn-start').disabled = true;

    mstEdges = [];
    visited.clear();
    let totalCost = 0;

    // Start with node 0
    let startNode = nodes[0];
    visited.add(startNode.id);
    
    let candidateEdges = [];
    
    // Initial candidates
    edges.forEach(e => {
        if (e.u.id === startNode.id || e.v.id === startNode.id) {
            candidateEdges.push(e);
        }
    });

    updateUI('SEARCHING', 1, 0);
    drawGraph(null, candidateEdges);
    await sleep(ANIMATION_SPEED);

    while (visited.size < nodes.length && candidateEdges.length > 0) {
        // Find best edge
        candidateEdges.sort((a, b) => a.weight - b.weight);
        
        // Filter out edges where both nodes are visited
        // We need to find the smallest edge connecting Visited to Unvisited
        let bestEdge = null;
        let targetNode = null;
        let edgeIndex = -1;

        for (let i = 0; i < candidateEdges.length; i++) {
            const e = candidateEdges[i];
            const uVisited = visited.has(e.u.id);
            const vVisited = visited.has(e.v.id);

            if (uVisited && !vVisited) {
                bestEdge = e;
                targetNode = e.v;
                edgeIndex = i;
                break;
            } else if (!uVisited && vVisited) {
                bestEdge = e;
                targetNode = e.u;
                edgeIndex = i;
                break;
            }
        }

        if (!bestEdge) {
            // No valid edges left (graph might be disconnected)
            break;
        }

        // Visualize Selection
        updateUI('SELECTING', visited.size, totalCost);
        drawGraph(bestEdge, candidateEdges);
        await sleep(ANIMATION_SPEED);

        // Add to MST
        mstEdges.push(bestEdge);
        visited.add(targetNode.id);
        totalCost += bestEdge.weight;
        
        // Remove used edge from candidates (optional optimization)
        candidateEdges.splice(edgeIndex, 1);

        // Add new candidates from the new node
        edges.forEach(e => {
            if ((e.u.id === targetNode.id && !visited.has(e.v.id)) || 
                (e.v.id === targetNode.id && !visited.has(e.u.id))) {
                candidateEdges.push(e);
            }
        });

        updateUI('ADDED', visited.size, totalCost);
        drawGraph(null, candidateEdges);
        await sleep(ANIMATION_SPEED);
    }

    updateUI('COMPLETED', visited.size, totalCost);
    drawGraph();
    isRunning = false;
    document.getElementById('btn-generate').disabled = false;
    document.getElementById('btn-start').disabled = false;
}

// Event Listeners
window.addEventListener('resize', resizeCanvas);

document.getElementById('btn-generate').addEventListener('click', () => {
    if (isRunning) return;
    generateGraph();
});

document.getElementById('btn-start').addEventListener('click', () => {
    if (isRunning) return;
    runPrims();
});

document.getElementById('speed-slider').addEventListener('input', (e) => {
    ANIMATION_SPEED = 1010 - e.target.value; // Invert: High value = Low delay
});

// Init
resizeCanvas();
generateGraph();
