import { apiRequest } from '../api.js';
import { navigate, escapeHtml } from '../state.js';

const DNA_COLORS = {
  demonstrating: { stroke: '#10b981', fill: 'rgba(16,185,129,0.2)', label: 'Demonstrating Understanding' },
  developing: { stroke: '#f59e0b', fill: 'rgba(245,185,66,0.2)', label: 'Developing' },
  needs_practice: { stroke: '#fb7185', fill: 'rgba(251,113,133,0.2)', label: 'Needs Practice' },
  not_assessed: { stroke: '#64748b', fill: 'rgba(100,116,139,0.2)', label: 'Not Assessed' },
  not_explored: { stroke: '#334155', fill: 'rgba(30,41,59,0.65)', label: 'Not Explored' }
};

export async function renderKnowledgeDna(container) {
  container.innerHTML = `<div class="card">Mapping your Knowledge DNA...</div>`;

  try {
    const { dna } = await apiRequest('/knowledge-dna');
    const dynasties = [...new Set(dna.nodes.map((n) => n.dynastyTitle))];
    let selectedNode = dna.nodes.find((n) => n.status !== 'not_explored') || dna.nodes[0];

    function draw() {
      // Layout nodes by dynasty columns inside a responsive SVG
      const colWidth = 220;
      const rowHeight = 86;
      const positioned = [];
      const coords = new Map();

      dynasties.forEach((dynName, colIdx) => {
        const dynNodes = dna.nodes.filter((n) => n.dynastyTitle === dynName);
        dynNodes.forEach((n, rowIdx) => {
          const x = 115 + colIdx * colWidth;
          const y = 70 + rowIdx * rowHeight;
          coords.set(n.id, { x, y });
          positioned.push({ ...n, x, y });
        });
      });

      const svgWidth = Math.max(920, dynasties.length * colWidth + 60);
      const maxRows = Math.max(...dynasties.map((d) => dna.nodes.filter((n) => n.dynastyTitle === d).length), 4);
      const svgHeight = Math.max(420, maxRows * rowHeight + 80);

      container.innerHTML = `
        <div class="flex-between mb-2">
          <div>
            <span class="badge badge-emerald">Signature Feature 03 · Living Concept Graph</span>
            <h1 class="font-display mt-1">Your Knowledge DNA</h1>
            <p class="text-muted">Click any concept node to inspect evidence, dependencies, and recommended next steps.</p>
          </div>
          <div class="flex-gap">
            ${Object.entries(DNA_COLORS).map(([k, v]) => `
              <span class="badge" style="border:1px solid ${v.stroke}; color:${v.stroke}">${v.label}</span>
            `).join('')}
          </div>
        </div>

        ${dna.impacts.length > 0 ? `
          <div class="card mb-2" style="border-color:var(--accent-rose); background:rgba(251,113,133,0.08)">
            <strong class="text-rose">Prerequisite Dependency Insight:</strong>
            <ul style="margin:0.4rem 0 0 1.2rem">
              ${dna.impacts.map((im) => `<li>${escapeHtml(im.message)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}

        <div class="card" style="overflow-x:auto; padding:1rem">
          <svg width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img" aria-label="Knowledge DNA Concept Connection Map">
            <!-- Dynasty headers -->
            ${dynasties.map((dName, i) => `
              <text x="${115 + i * colWidth}" y="28" text-anchor="middle" fill="#f5b942" font-size="13" font-weight="700" font-family="Cinzel, serif">${escapeHtml(dName)}</text>
            `).join('')}

            <!-- Prerequisite edges -->
            ${dna.edges.map((e) => {
              const from = coords.get(e.prerequisite_topic_id);
              const to = coords.get(e.topic_id);
              if (!from || !to) return '';
              return `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" stroke="rgba(148,163,184,0.35)" stroke-width="2" stroke-dasharray="5,4" />`;
            }).join('')}

            <!-- Concept nodes -->
            ${positioned.map((n) => {
              const st = DNA_COLORS[n.status] || DNA_COLORS.not_explored;
              const isSelected = selectedNode && selectedNode.id === n.id;
              return `
                <g class="dna-node-g" data-dna-id="${n.id}" style="cursor:pointer">
                  <rect x="${n.x - 92}" y="${n.y - 26}" width="184" height="52" rx="14"
                    fill="${st.fill}" stroke="${isSelected ? '#ffffff' : st.stroke}" stroke-width="${isSelected ? 3 : 2}" />
                  <text x="${n.x}" y="${n.y - 4}" text-anchor="middle" fill="#f1f5f9" font-size="12" font-weight="700">
                    ${escapeHtml(n.regionName.slice(0, 22))}
                  </text>
                  <text x="${n.x}" y="${n.y + 14}" text-anchor="middle" fill="#cbd5e1" font-size="11">
                    ${n.masteryScore ? `${n.masteryScore}% · ` : ''}${escapeHtml(st.label.split(' ')[0])}
                  </text>
                </g>
              `;
            }).join('')}
          </svg>
        </div>

        <div class="cards-grid-2 mt-2">
          <div class="card card-cyan">
            <span class="badge badge-cyan">Selected Concept Node</span>
            <h2 class="mt-1">${escapeHtml(selectedNode.regionName)}: ${escapeHtml(selectedNode.title)}</h2>
            <p class="text-muted">Status: <strong>${escapeHtml((DNA_COLORS[selectedNode.status] || DNA_COLORS.not_explored).label)}</strong> · Mastery Indicator: <strong>${selectedNode.masteryScore}%</strong></p>
            ${selectedNode.concepts.length ? `
              <div class="mt-2">
                ${selectedNode.concepts.map((c) => `
                  <div style="padding:0.5rem 0; border-bottom:1px solid var(--border-subtle)">
                    <div class="flex-between">
                      <strong>${escapeHtml(c.concept_name)}</strong>
                      <span>${c.correct_count}/${c.attempts_count} checks (${c.mastery_score}%)</span>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : '<p class="text-muted mt-1">No practice evidence recorded here yet—explore whenever you feel curious!</p>'}
            <button type="button" class="btn btn-gold btn-sm mt-2" id="dna-open-topic">Open ${escapeHtml(selectedNode.regionName)} →</button>
          </div>

          <div class="card">
            <h3>Recent Learning Evidence</h3>
            ${dna.evidence.length === 0 ? '<p class="text-muted">Complete missions or simulations to populate your DNA timeline.</p>' : dna.evidence.slice(0, 6).map((ev) => `
              <div style="padding:0.5rem 0; border-bottom:1px solid var(--border-subtle); font-size:0.86rem">
                <div class="flex-between">
                  <strong>${escapeHtml(ev.topic_title)}</strong>
                  <span class="${ev.delta_score >= 0 ? 'text-emerald' : 'text-rose'}">${ev.delta_score >= 0 ? `+${ev.delta_score}` : ev.delta_score}</span>
                </div>
                <div class="text-muted">${escapeHtml(ev.note)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;

      container.querySelectorAll('[data-dna-id]').forEach((g) => {
        g.addEventListener('click', () => {
          selectedNode = dna.nodes.find((n) => n.id === g.dataset.dnaId) || selectedNode;
          draw();
        });
      });

      document.getElementById('dna-open-topic')?.addEventListener('click', () => {
        navigate('topic', { topicId: selectedNode.id });
      });
    }

    draw();
  } catch (err) {
    container.innerHTML = `<div class="card text-rose">Failed to build Knowledge DNA: ${escapeHtml(err.message)}</div>`;
  }
}
