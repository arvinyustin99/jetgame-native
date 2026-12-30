import { OP } from '../js/canvas/ops.js';

const css = (b, i) =>
  `rgba(${Math.round(b[i] * 255)},${Math.round(b[i + 1] * 255)},${Math.round(b[i + 2] * 255)},${b[i + 3]})`;
const ALIGNMENTS = ['left', 'center', 'right'], BASELINES = ['alphabetic', 'middle', 'top', 'bottom'];
const CAPS = ['butt', 'round', 'square'], JOINS = ['miter', 'round', 'bevel'];
// numbers and texts recorded by js/canvas/context.js
export function replay(x, b, s) {
  let i = 0, P = null;
  const n = b.length;
  while (i < n) {
    const o = b[i++], t = P || x;
    switch (o) {
      case OP.save: x.save(); break;
      case OP.restore: x.restore(); break;
      case OP.setTransform:
        x.setTransform(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4], b[i + 5]);
        i += 6;
        break;
      case OP.beginPath: x.beginPath(); break;
      case OP.moveTo:
        t.moveTo(b[i], b[i + 1]);
        i += 2;
        break;
      case OP.lineTo:
        t.lineTo(b[i], b[i + 1]);
        i += 2;
        break;
      case OP.closePath: t.closePath(); break;
      case OP.rect:
        t.rect(b[i], b[i + 1], b[i + 2], b[i + 3]);
        i += 4;
        break;
      case OP.arc:
        t.arc(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4], !!b[i + 5]);
        i += 6;
        break;
      case OP.ellipse:
        t.ellipse(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4], b[i + 5], b[i + 6], !!b[i + 7]);
        i += 8;
        break;
      case OP.arcTo:
        t.arcTo(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4]);
        i += 5;
        break;
      case OP.quadraticCurveTo:
        t.quadraticCurveTo(b[i], b[i + 1], b[i + 2], b[i + 3]);
        i += 4;
        break;
      case OP.bezierCurveTo:
        t.bezierCurveTo(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4], b[i + 5]);
        i += 6;
        break;
      case OP.roundRect:
        t.roundRect(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4]);
        i += 5;
        break;
      case OP.beginPath2D: P = new Path2D(); break;
      case OP.endPath2D: P = null; break;
      case OP.fill: {
        const r = b[i++] ? 'evenodd' : 'nonzero';
        if (P) x.fill(P, r);
        else x.fill(r);
        break;
      }
      case OP.stroke:
        if (P) x.stroke(P);
        else x.stroke();
        break;
      case OP.clip: {
        const r = b[i++] ? 'evenodd' : 'nonzero';
        if (P) x.clip(P, r);
        else x.clip(r);
        break;
      }
      case OP.fillRect:
        x.fillRect(b[i], b[i + 1], b[i + 2], b[i + 3]);
        i += 4;
        break;
      case OP.strokeRect:
        x.strokeRect(b[i], b[i + 1], b[i + 2], b[i + 3]);
        i += 4;
        break;
      case OP.clearRect:
        x.clearRect(b[i], b[i + 1], b[i + 2], b[i + 3]);
        i += 4;
        break;
      case OP.clearAll:
        x.save();
        x.resetTransform();
        x.clearRect(0, 0, x.canvas.width, x.canvas.height);
        x.restore();
        break;
      case OP.fillText:
        x.fillText(s[b[i]], b[i + 1], b[i + 2]);
        i += 3;
        break;
      case OP.strokeText:
        x.strokeText(s[b[i]], b[i + 1], b[i + 2]);
        i += 3;
        break;
      case OP.drawImage: i += 9; break;
      case OP.fillColor:
        x.fillStyle = css(b, i);
        i += 4;
        break;
      case OP.strokeColor:
        x.strokeStyle = css(b, i);
        i += 4;
        break;
      case OP.fillGradient:
      case OP.strokeGradient: {
        const a = b.slice(i + 1, i + 7),
          g = b[i] ? x.createRadialGradient(...a) : x.createLinearGradient(a[0], a[1], a[2], a[3]),
          k = b[i + 7];
        i += 8;
        for (let j = 0; j < k; j++, i += 5) g.addColorStop(b[i], css(b, i + 1));
        if (o === OP.fillGradient) x.fillStyle = g;
        else x.strokeStyle = g;
        break;
      }
      case OP.lineWidth: x.lineWidth = b[i++]; break;
      case OP.lineCap: x.lineCap = CAPS[b[i++]]; break;
      case OP.lineJoin: x.lineJoin = JOINS[b[i++]]; break;
      case OP.lineDash: {
        const k = b[i++];
        x.setLineDash(b.slice(i, i + k));
        i += k;
        break;
      }
      case OP.lineDashOffset: x.lineDashOffset = b[i++]; break;
      case OP.font: x.font = s[b[i++]]; break;
      case OP.textAlign: x.textAlign = ALIGNMENTS[b[i++]]; break;
      case OP.textBaseline: x.textBaseline = BASELINES[b[i++]]; break;
      case OP.globalAlpha: x.globalAlpha = b[i++]; break;
      case OP.shadow:
        x.shadowColor = css(b, i);
        x.shadowBlur = b[i + 4];
        x.shadowOffsetX = b[i + 5];
        x.shadowOffsetY = b[i + 6];
        i += 7;
        break;
      case OP.imageSmoothing: x.imageSmoothingEnabled = !!b[i++]; break;
      case OP.letterSpacing: x.letterSpacing = b[i++] + 'px'; break;
      case OP.miterLimit: x.miterLimit = b[i++]; break;
      default: throw new Error('drawing command ' + o);
    }
  }
}
