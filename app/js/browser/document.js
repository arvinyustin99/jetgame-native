// The document, built from the game's own template.
import TEMPLATE from '../../../web/template.html';
import { Text } from './node.js';
import { Element, createElement } from './element.js';
import { parseInto } from './html.js';

const FRAGMENT_NODE = 11;

class Document extends Element {
  constructor() {
    super('#document');
    this.hidden = false;
    this.title = '';
    this.fullscreenElement = null;
    this.visibilityState = 'visible';
  }

  createElement(tag) {
    return createElement(tag);
  }

  createElementNS(namespace, tag) {
    return createElement(tag);
  }

  createTextNode(text) {
    return new Text(text);
  }

  createDocumentFragment() {
    const fragment = new Element('#fragment');
    fragment.nodeType = FRAGMENT_NODE;
    return fragment;
  }

  hasFocus() {
    return true;
  }
}

const doc = (globalThis.document = new Document());
const [html, head, body] = ['html', 'head', 'body'].map((tag) => new Element(tag));
html.append(head, body);
doc.appendChild(html);
Object.assign(doc, { documentElement: html, head, body });
parseInto(body, TEMPLATE.slice(TEMPLATE.indexOf('<body>') + 6, TEMPLATE.indexOf('<script>/*__GAME_JS__*/')));
