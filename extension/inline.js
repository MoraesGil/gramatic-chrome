// Measure the user's actual text. A Range never modifies the editable DOM, caret or undo stack.
(() => {
  'use strict';

  function getRects(field, issue, part) {
    if (part) {
      if (!field.contains(part.node) || part.node.length < issue.end - part.start) return [];
      const range = document.createRange();
      range.setStart(part.node, issue.start - part.start);
      range.setEnd(part.node, issue.end - part.start);
      return range.getClientRects();
    }
    // Older Chrome versions can still review the same issues from the counter.
    if (!field.createValueRange || field.isContentEditable) return [];
    const range = field.createValueRange(issue.start, issue.end);
    try {
      return range.getClientRects();
    } finally {
      range.disconnect();
    }
  }

  // The paint layer is outside the editor. Clip to its scrolling ancestors, including the viewport.
  function clipRect(field) {
    let left = 0, top = 0, right = innerWidth, bottom = innerHeight;
    for (let el = field; el; el = el.parentElement) {
      const css = getComputedStyle(el);
      const clipX = el === field || css.overflowX !== 'visible';
      const clipY = el === field || css.overflowY !== 'visible';
      if (!clipX && !clipY) continue;
      const box = el.getBoundingClientRect();
      const sx = box.width / el.offsetWidth || 1;
      const sy = box.height / el.offsetHeight || 1;
      if (clipX) {
        const x = box.left + el.clientLeft * sx;
        left = Math.max(left, x);
        right = Math.min(right, x + el.clientWidth * sx);
      }
      if (clipY) {
        const y = box.top + el.clientTop * sy;
        top = Math.max(top, y);
        bottom = Math.min(bottom, y + el.clientHeight * sy);
      }
    }
    return { left, top, right, bottom };
  }

  function paint(layer, field, issues, active, partFor = () => null) {
    const clip = clipRect(field);
    const boxes = [];
    const fragment = document.createDocumentFragment();
    for (const issue of issues) {
      for (const rect of getRects(field, issue, partFor(issue))) {
        const left = Math.max(clip.left, rect.left);
        const top = Math.max(clip.top, rect.top);
        const right = Math.min(clip.right, rect.right);
        const bottom = Math.min(clip.bottom, rect.bottom);
        // Avoid detached underlines when a line is only partly scrolled into view.
        if (right - left < 1 || bottom - top < rect.height / 2 || rect.height < 2) continue;
        const mark = document.createElement('i');
        mark.dataset.gramaticMark = '';
        if (issue.rule === 'style' || issue.rule === 'technical-name' || issue.rule === 'capitalization') mark.classList.add('style');
        if (active === issue) mark.classList.add('active');
        Object.assign(mark.style, {
          left: left + 'px', top: top + 'px',
          width: (right - left) + 'px', height: (bottom - top) + 'px',
        });
        fragment.append(mark);
        boxes.push({ left, top, right, bottom, issue });
      }
    }
    layer.replaceChildren(fragment);
    return boxes;
  }

  globalThis.Gramatic.paint = paint;
})();
