export function typeTitle(elementId, lines, { typeSpeeds = [50], lineBreakDelay = 500 } = {}) {
  const el = document.getElementById(elementId);
  let lineIndex = 0;
  let charIndex = 0;
  let currentTextNode = document.createTextNode('');
  el.appendChild(currentTextNode);

  function getSpeed() {
    return typeSpeeds[Math.min(lineIndex, typeSpeeds.length - 1)];
  }

  function typeNext() {
    if (lineIndex >= lines.length) return;

    const line = lines[lineIndex];
    if (charIndex < line.length) {
      currentTextNode.textContent += line[charIndex];
      charIndex++;
      setTimeout(typeNext, getSpeed());
    } else {
      lineIndex++;
      charIndex = 0;
      if (lineIndex < lines.length) {
        el.appendChild(document.createElement('br'));
        currentTextNode = document.createTextNode('');
        el.appendChild(currentTextNode);
        setTimeout(typeNext, lineBreakDelay);
      }
    }
  }

  typeNext();
}
