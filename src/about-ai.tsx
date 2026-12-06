import "./about-ai.css";

export default function AboutNeuralNetwork() {
  return <div className="about-neural" role="img" aria-label="Animated conceptual neural network connecting curiosity, knowledge and experience through learning and building to purpose">
    <svg viewBox="0 0 340 128" aria-hidden="true" focusable="false">
      <g className="about-neural-edges"><path d="M38 22L168 31L300 64M38 64L168 31M38 106L168 31M38 22L168 97L300 64M38 64L168 97M38 106L168 97M38 64L300 64"/></g>
      <g className="about-neural-signals"><path pathLength="100" d="M38 22L168 31L300 64"/><path pathLength="100" d="M38 106L168 97L300 64"/><path pathLength="100" d="M38 64L168 31L300 64"/></g>
      <g className="about-neural-nodes"><circle cx="38" cy="22" r="5"/><circle cx="38" cy="64" r="5"/><circle cx="38" cy="106" r="5"/><circle cx="168" cy="31" r="7"/><circle cx="168" cy="97" r="7"/><circle cx="300" cy="64" r="12"/></g>
      <g className="about-neural-cores"><circle cx="38" cy="22" r="2"/><circle cx="38" cy="64" r="2"/><circle cx="38" cy="106" r="2"/><circle cx="168" cy="31" r="3"/><circle cx="168" cy="97" r="3"/><circle cx="300" cy="64" r="5"/></g>
      <g className="about-neural-labels"><text x="38" y="12">Curiosity</text><text x="38" y="54">Knowledge</text><text x="38" y="122">Experience</text><text x="168" y="18">Learning</text><text x="168" y="115">Building</text><text x="300" y="88">Purpose</text></g>
    </svg>
  </div>;
}
export function AboutTerminal() {
  return <div className="about-ai-terminal"><span aria-hidden="true">›</span><span className="about-ai-terminal-words" aria-hidden="true"><span>Learning.</span><span>Building.</span><span>Exploring AI.</span></span><span className="about-ai-cursor" aria-hidden="true">_</span><span className="about-ai-sr">Learning. Building. Exploring AI.</span></div>;
}
export function AboutTechnologyLabels() {
  return <div className="about-ai-tags" aria-label="Areas of interest"><span>Software Engineering</span><span>Artificial Intelligence</span><span>Technology</span></div>;
}
