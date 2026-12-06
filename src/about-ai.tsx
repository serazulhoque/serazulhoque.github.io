import "./about-ai.css";

export default function AboutNeuralNetwork() {
  return <div className="about-neural" role="img" aria-label="Animated conceptual neural network connecting curiosity, knowledge and experience to learning, AI, solutions and purpose">
    <svg viewBox="0 0 425 174" aria-hidden="true" focusable="false">
      <g className="about-neural-edges"><path d="M40 26L155 24M40 26L155 65M40 26L155 106M40 26L155 147M40 85L155 24M40 85L155 65M40 85L155 106M40 85L155 147M40 144L155 24M40 144L155 65M40 144L155 106M40 144L155 147M155 24L270 44M155 24L270 85M155 24L270 126M155 65L270 44M155 65L270 85M155 65L270 126M155 106L270 44M155 106L270 85M155 106L270 126M155 147L270 44M155 147L270 85M155 147L270 126M270 44L385 85M270 85L385 85M270 126L385 85"/></g>
      <g className="about-neural-signals"><path pathLength="100" d="M40 26L155 24L270 44L385 85"/><path pathLength="100" d="M40 85L155 106L270 126L385 85"/><path pathLength="100" d="M40 144L155 65L270 85L385 85"/><path pathLength="100" d="M40 26L155 147L270 126L385 85"/><path pathLength="100" d="M40 144L155 24L270 85L385 85"/><path pathLength="100" d="M40 85L155 65L270 44L385 85"/></g>
      <g className="about-neural-nodes"><circle cx="40" cy="26" r="5"/><circle cx="40" cy="85" r="5"/><circle cx="40" cy="144" r="5"/><circle cx="155" cy="24" r="5"/><circle cx="155" cy="65" r="5"/><circle cx="155" cy="106" r="5"/><circle cx="155" cy="147" r="5"/><circle cx="270" cy="44" r="5"/><circle cx="270" cy="85" r="5"/><circle cx="270" cy="126" r="5"/><circle cx="385" cy="85" r="12"/></g>
      <g className="about-neural-cores"><circle cx="40" cy="26" r="2.5"/><circle cx="40" cy="85" r="2.5"/><circle cx="40" cy="144" r="2.5"/><circle cx="155" cy="24" r="2.5"/><circle cx="155" cy="65" r="2.5"/><circle cx="155" cy="106" r="2.5"/><circle cx="155" cy="147" r="2.5"/><circle cx="270" cy="44" r="2.5"/><circle cx="270" cy="85" r="2.5"/><circle cx="270" cy="126" r="2.5"/><circle cx="385" cy="85" r="5"/></g>
      <circle className="about-neural-ring" cx="385" cy="85" r="18"/>
      <g className="about-neural-labels"><text x="40" y="16">Curiosity</text><text x="40" y="75">Knowledge</text><text x="40" y="134">Experience</text><text x="155" y="14">Learning</text><text x="155" y="55">Logic</text><text x="155" y="96">Systems</text><text x="155" y="137">Building</text><text x="270" y="34">AI</text><text x="270" y="75">Design</text><text x="270" y="116">Solutions</text><text x="385" y="111">Purpose</text></g>
    </svg>
  </div>;
}
export function AboutTerminal() {
  return <div className="about-ai-terminal"><span aria-hidden="true">›</span><span className="about-ai-terminal-words" aria-hidden="true"><span>Learning.</span><span>Building.</span><span>Exploring AI.</span></span><span className="about-ai-cursor" aria-hidden="true">_</span><span className="about-ai-sr">Learning. Building. Exploring AI.</span></div>;
}
export function AboutTechnologyLabels() {
  return <div className="about-ai-tags" aria-label="Areas of interest"><span>Software Engineering</span><span>Artificial Intelligence</span><span>Technology</span></div>;
}
