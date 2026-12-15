#!/usr/bin/env node
import { createRequire as __cr } from "node:module";
const require = __cr(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS({
  "node_modules/yaml/dist/nodes/identity.js"(exports) {
    "use strict";
    var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
    var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
    var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
    var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
    var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
    var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
    var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
    var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
    var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
    var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
    var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
    var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
    var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
    function isCollection(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case MAP:
          case SEQ:
            return true;
        }
      return false;
    }
    function isNode(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case ALIAS:
          case MAP:
          case SCALAR:
          case SEQ:
            return true;
        }
      return false;
    }
    var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
    exports.ALIAS = ALIAS;
    exports.DOC = DOC;
    exports.MAP = MAP;
    exports.NODE_TYPE = NODE_TYPE;
    exports.PAIR = PAIR;
    exports.SCALAR = SCALAR;
    exports.SEQ = SEQ;
    exports.hasAnchor = hasAnchor;
    exports.isAlias = isAlias;
    exports.isCollection = isCollection;
    exports.isDocument = isDocument;
    exports.isMap = isMap;
    exports.isNode = isNode;
    exports.isPair = isPair;
    exports.isScalar = isScalar;
    exports.isSeq = isSeq;
  }
});

// node_modules/yaml/dist/visit.js
var require_visit = __commonJS({
  "node_modules/yaml/dist/visit.js"(exports) {
    "use strict";
    var identity = require_identity();
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove node");
    function visit(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        visit_(null, node, visitor_, Object.freeze([]));
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    function visit_(key, node, visitor, path32) {
      const ctrl = callVisitor(key, node, visitor, path32);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path32, ctrl);
        return visit_(key, ctrl, visitor, path32);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path32 = Object.freeze(path32.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = visit_(i, node.items[i], visitor, path32);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path32 = Object.freeze(path32.concat(node));
          const ck = visit_("key", node.key, visitor, path32);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = visit_("value", node.value, visitor, path32);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    async function visitAsync(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        await visitAsync_(null, node, visitor_, Object.freeze([]));
    }
    visitAsync.BREAK = BREAK;
    visitAsync.SKIP = SKIP;
    visitAsync.REMOVE = REMOVE;
    async function visitAsync_(key, node, visitor, path32) {
      const ctrl = await callVisitor(key, node, visitor, path32);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path32, ctrl);
        return visitAsync_(key, ctrl, visitor, path32);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path32 = Object.freeze(path32.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = await visitAsync_(i, node.items[i], visitor, path32);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path32 = Object.freeze(path32.concat(node));
          const ck = await visitAsync_("key", node.key, visitor, path32);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = await visitAsync_("value", node.value, visitor, path32);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    function initVisitor(visitor) {
      if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
        return Object.assign({
          Alias: visitor.Node,
          Map: visitor.Node,
          Scalar: visitor.Node,
          Seq: visitor.Node
        }, visitor.Value && {
          Map: visitor.Value,
          Scalar: visitor.Value,
          Seq: visitor.Value
        }, visitor.Collection && {
          Map: visitor.Collection,
          Seq: visitor.Collection
        }, visitor);
      }
      return visitor;
    }
    function callVisitor(key, node, visitor, path32) {
      if (typeof visitor === "function")
        return visitor(key, node, path32);
      if (identity.isMap(node))
        return visitor.Map?.(key, node, path32);
      if (identity.isSeq(node))
        return visitor.Seq?.(key, node, path32);
      if (identity.isPair(node))
        return visitor.Pair?.(key, node, path32);
      if (identity.isScalar(node))
        return visitor.Scalar?.(key, node, path32);
      if (identity.isAlias(node))
        return visitor.Alias?.(key, node, path32);
      return void 0;
    }
    function replaceNode(key, path32, node) {
      const parent = path32[path32.length - 1];
      if (identity.isCollection(parent)) {
        parent.items[key] = node;
      } else if (identity.isPair(parent)) {
        if (key === "key")
          parent.key = node;
        else
          parent.value = node;
      } else if (identity.isDocument(parent)) {
        parent.contents = node;
      } else {
        const pt = identity.isAlias(parent) ? "alias" : "scalar";
        throw new Error(`Cannot replace node with ${pt} parent`);
      }
    }
    exports.visit = visit;
    exports.visitAsync = visitAsync;
  }
});

// node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS({
  "node_modules/yaml/dist/doc/directives.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    var escapeChars = {
      "!": "%21",
      ",": "%2C",
      "[": "%5B",
      "]": "%5D",
      "{": "%7B",
      "}": "%7D"
    };
    var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
    var Directives = class _Directives {
      constructor(yaml, tags) {
        this.docStart = null;
        this.docEnd = false;
        this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
        this.tags = Object.assign({}, _Directives.defaultTags, tags);
      }
      clone() {
        const copy = new _Directives(this.yaml, this.tags);
        copy.docStart = this.docStart;
        return copy;
      }
      /**
       * During parsing, get a Directives instance for the current document and
       * update the stream state according to the current version's spec.
       */
      atDocument() {
        const res = new _Directives(this.yaml, this.tags);
        switch (this.yaml.version) {
          case "1.1":
            this.atNextDocument = true;
            break;
          case "1.2":
            this.atNextDocument = false;
            this.yaml = {
              explicit: _Directives.defaultYaml.explicit,
              version: "1.2"
            };
            this.tags = Object.assign({}, _Directives.defaultTags);
            break;
        }
        return res;
      }
      /**
       * @param onError - May be called even if the action was successful
       * @returns `true` on success
       */
      add(line, onError) {
        if (this.atNextDocument) {
          this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
          this.tags = Object.assign({}, _Directives.defaultTags);
          this.atNextDocument = false;
        }
        const parts = line.trim().split(/[ \t]+/);
        const name = parts.shift();
        switch (name) {
          case "%TAG": {
            if (parts.length !== 2) {
              onError(0, "%TAG directive should contain exactly two parts");
              if (parts.length < 2)
                return false;
            }
            const [handle, prefix] = parts;
            this.tags[handle] = prefix;
            return true;
          }
          case "%YAML": {
            this.yaml.explicit = true;
            if (parts.length !== 1) {
              onError(0, "%YAML directive should contain exactly one part");
              return false;
            }
            const [version2] = parts;
            if (version2 === "1.1" || version2 === "1.2") {
              this.yaml.version = version2;
              return true;
            } else {
              const isValid = /^\d+\.\d+$/.test(version2);
              onError(6, `Unsupported YAML version ${version2}`, isValid);
              return false;
            }
          }
          default:
            onError(0, `Unknown directive ${name}`, true);
            return false;
        }
      }
      /**
       * Resolves a tag, matching handles to those defined in %TAG directives.
       *
       * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
       *   `'!local'` tag, or `null` if unresolvable.
       */
      tagName(source, onError) {
        if (source === "!")
          return "!";
        if (source[0] !== "!") {
          onError(`Not a valid tag: ${source}`);
          return null;
        }
        if (source[1] === "<") {
          const verbatim = source.slice(2, -1);
          if (verbatim === "!" || verbatim === "!!") {
            onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
            return null;
          }
          if (source[source.length - 1] !== ">")
            onError("Verbatim tags must end with a >");
          return verbatim;
        }
        const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
        if (!suffix)
          onError(`The ${source} tag has no suffix`);
        const prefix = this.tags[handle];
        if (prefix) {
          try {
            return prefix + decodeURIComponent(suffix);
          } catch (error) {
            onError(String(error));
            return null;
          }
        }
        if (handle === "!")
          return source;
        onError(`Could not resolve tag: ${source}`);
        return null;
      }
      /**
       * Given a fully resolved tag, returns its printable string form,
       * taking into account current tag prefixes and defaults.
       */
      tagString(tag) {
        for (const [handle, prefix] of Object.entries(this.tags)) {
          if (tag.startsWith(prefix))
            return handle + escapeTagName(tag.substring(prefix.length));
        }
        return tag[0] === "!" ? tag : `!<${tag}>`;
      }
      toString(doc) {
        const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
        const tagEntries = Object.entries(this.tags);
        let tagNames;
        if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
          const tags = {};
          visit.visit(doc.contents, (_key, node) => {
            if (identity.isNode(node) && node.tag)
              tags[node.tag] = true;
          });
          tagNames = Object.keys(tags);
        } else
          tagNames = [];
        for (const [handle, prefix] of tagEntries) {
          if (handle === "!!" && prefix === "tag:yaml.org,2002:")
            continue;
          if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
            lines.push(`%TAG ${handle} ${prefix}`);
        }
        return lines.join("\n");
      }
    };
    Directives.defaultYaml = { explicit: false, version: "1.2" };
    Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
    exports.Directives = Directives;
  }
});

// node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS({
  "node_modules/yaml/dist/doc/anchors.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    function anchorIsValid(anchor) {
      if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
        const sa = JSON.stringify(anchor);
        const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
        throw new Error(msg);
      }
      return true;
    }
    function anchorNames(root) {
      const anchors = /* @__PURE__ */ new Set();
      visit.visit(root, {
        Value(_key, node) {
          if (node.anchor)
            anchors.add(node.anchor);
        }
      });
      return anchors;
    }
    function findNewAnchor(prefix, exclude) {
      for (let i = 1; true; ++i) {
        const name = `${prefix}${i}`;
        if (!exclude.has(name))
          return name;
      }
    }
    function createNodeAnchors(doc, prefix) {
      const aliasObjects = [];
      const sourceObjects = /* @__PURE__ */ new Map();
      let prevAnchors = null;
      return {
        onAnchor: (source) => {
          aliasObjects.push(source);
          prevAnchors ?? (prevAnchors = anchorNames(doc));
          const anchor = findNewAnchor(prefix, prevAnchors);
          prevAnchors.add(anchor);
          return anchor;
        },
        /**
         * With circular references, the source node is only resolved after all
         * of its child nodes are. This is why anchors are set only after all of
         * the nodes have been created.
         */
        setAnchors: () => {
          for (const source of aliasObjects) {
            const ref = sourceObjects.get(source);
            if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
              ref.node.anchor = ref.anchor;
            } else {
              const error = new Error("Failed to resolve repeated object (this should not happen)");
              error.source = source;
              throw error;
            }
          }
        },
        sourceObjects
      };
    }
    exports.anchorIsValid = anchorIsValid;
    exports.anchorNames = anchorNames;
    exports.createNodeAnchors = createNodeAnchors;
    exports.findNewAnchor = findNewAnchor;
  }
});

// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS({
  "node_modules/yaml/dist/doc/applyReviver.js"(exports) {
    "use strict";
    function applyReviver(reviver, obj, key, val) {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          for (let i = 0, len = val.length; i < len; ++i) {
            const v0 = val[i];
            const v1 = applyReviver(reviver, val, String(i), v0);
            if (v1 === void 0)
              delete val[i];
            else if (v1 !== v0)
              val[i] = v1;
          }
        } else if (val instanceof Map) {
          for (const k of Array.from(val.keys())) {
            const v0 = val.get(k);
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              val.delete(k);
            else if (v1 !== v0)
              val.set(k, v1);
          }
        } else if (val instanceof Set) {
          for (const v0 of Array.from(val)) {
            const v1 = applyReviver(reviver, val, v0, v0);
            if (v1 === void 0)
              val.delete(v0);
            else if (v1 !== v0) {
              val.delete(v0);
              val.add(v1);
            }
          }
        } else {
          for (const [k, v0] of Object.entries(val)) {
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              delete val[k];
            else if (v1 !== v0)
              val[k] = v1;
          }
        }
      }
      return reviver.call(obj, key, val);
    }
    exports.applyReviver = applyReviver;
  }
});

// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS({
  "node_modules/yaml/dist/nodes/toJS.js"(exports) {
    "use strict";
    var identity = require_identity();
    function toJS(value, arg, ctx) {
      if (Array.isArray(value))
        return value.map((v, i) => toJS(v, String(i), ctx));
      if (value && typeof value.toJSON === "function") {
        if (!ctx || !identity.hasAnchor(value))
          return value.toJSON(arg, ctx);
        const data = { aliasCount: 0, count: 1, res: void 0 };
        ctx.anchors.set(value, data);
        ctx.onCreate = (res2) => {
          data.res = res2;
          delete ctx.onCreate;
        };
        const res = value.toJSON(arg, ctx);
        if (ctx.onCreate)
          ctx.onCreate(res);
        return res;
      }
      if (typeof value === "bigint" && !ctx?.keep)
        return Number(value);
      return value;
    }
    exports.toJS = toJS;
  }
});

// node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS({
  "node_modules/yaml/dist/nodes/Node.js"(exports) {
    "use strict";
    var applyReviver = require_applyReviver();
    var identity = require_identity();
    var toJS = require_toJS();
    var NodeBase = class {
      constructor(type) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: type });
      }
      /** Create a copy of this node.  */
      clone() {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** A plain JavaScript representation of this node. */
      toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        if (!identity.isDocument(doc))
          throw new TypeError("A document argument is required");
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc,
          keep: true,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this, "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
    };
    exports.NodeBase = NodeBase;
  }
});

// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS({
  "node_modules/yaml/dist/nodes/Alias.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var visit = require_visit();
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var Alias = class extends Node.NodeBase {
      constructor(source) {
        super(identity.ALIAS);
        this.source = source;
        Object.defineProperty(this, "tag", {
          set() {
            throw new Error("Alias nodes cannot have tags");
          }
        });
      }
      /**
       * Resolve the value of this alias within `doc`, finding the last
       * instance of the `source` anchor before this node.
       */
      resolve(doc, ctx) {
        if (ctx?.maxAliasCount === 0)
          throw new ReferenceError("Alias resolution is disabled");
        let nodes;
        if (ctx?.aliasResolveCache) {
          nodes = ctx.aliasResolveCache;
        } else {
          nodes = [];
          visit.visit(doc, {
            Node: (_key, node) => {
              if (identity.isAlias(node) || identity.hasAnchor(node))
                nodes.push(node);
            }
          });
          if (ctx)
            ctx.aliasResolveCache = nodes;
        }
        let found = void 0;
        for (const node of nodes) {
          if (node === this)
            break;
          if (node.anchor === this.source)
            found = node;
        }
        if (found && ctx) {
          const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
          let data = anchors2.get(found);
          if (!data) {
            toJS.toJS(found, null, ctx);
            data = anchors2.get(found);
          }
          if (data?.res === void 0) {
            const msg = "This should not happen: Alias anchor was not resolved?";
            throw new ReferenceError(msg);
          }
          if (maxAliasCount >= 0) {
            data.count += 1;
            if (data.aliasCount === 0)
              data.aliasCount = getAliasCount(doc2, found, anchors2);
            if (data.count * data.aliasCount > maxAliasCount) {
              const msg = "Excessive alias count indicates a resource exhaustion attack";
              throw new ReferenceError(msg);
            }
          }
        }
        return found;
      }
      toJSON(_arg, ctx) {
        if (!ctx)
          return { source: this.source };
        const source = this.resolve(ctx.doc, ctx);
        if (!source) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new ReferenceError(msg);
        }
        return ctx.anchors.get(source).res;
      }
      toString(ctx, _onComment, _onChompKeep) {
        const src = `*${this.source}`;
        if (ctx) {
          anchors.anchorIsValid(this.source);
          if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
            const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
            throw new Error(msg);
          }
          if (ctx.implicitKey)
            return `${src} `;
        }
        return src;
      }
    };
    function getAliasCount(doc, node, anchors2) {
      if (identity.isAlias(node)) {
        const source = node.resolve(doc);
        const anchor = anchors2 && source && anchors2.get(source);
        return anchor ? anchor.count * anchor.aliasCount : 0;
      } else if (identity.isCollection(node)) {
        let count = 0;
        for (const item of node.items) {
          const c = getAliasCount(doc, item, anchors2);
          if (c > count)
            count = c;
        }
        return count;
      } else if (identity.isPair(node)) {
        const kc = getAliasCount(doc, node.key, anchors2);
        const vc = getAliasCount(doc, node.value, anchors2);
        return Math.max(kc, vc);
      }
      return 1;
    }
    exports.Alias = Alias;
  }
});

// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS({
  "node_modules/yaml/dist/nodes/Scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
    var Scalar = class extends Node.NodeBase {
      constructor(value) {
        super(identity.SCALAR);
        this.value = value;
      }
      toJSON(arg, ctx) {
        return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
      }
      toString() {
        return String(this.value);
      }
    };
    Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
    Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
    Scalar.PLAIN = "PLAIN";
    Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
    Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
    exports.Scalar = Scalar;
    exports.isScalarValue = isScalarValue;
  }
});

// node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS({
  "node_modules/yaml/dist/doc/createNode.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var defaultTagPrefix = "tag:yaml.org,2002:";
    function findTagObject(value, tagName, tags) {
      if (tagName) {
        const match = tags.filter((t) => t.tag === tagName);
        const tagObj = match.find((t) => !t.format) ?? match[0];
        if (!tagObj)
          throw new Error(`Tag ${tagName} not found`);
        return tagObj;
      }
      return tags.find((t) => t.identify?.(value) && !t.format);
    }
    function createNode(value, tagName, ctx) {
      if (identity.isDocument(value))
        value = value.contents;
      if (identity.isNode(value))
        return value;
      if (identity.isPair(value)) {
        const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
        map.items.push(value);
        return map;
      }
      if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
        value = value.valueOf();
      }
      const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
      let ref = void 0;
      if (aliasDuplicateObjects && value && typeof value === "object") {
        ref = sourceObjects.get(value);
        if (ref) {
          ref.anchor ?? (ref.anchor = onAnchor(value));
          return new Alias.Alias(ref.anchor);
        } else {
          ref = { anchor: null, node: null };
          sourceObjects.set(value, ref);
        }
      }
      if (tagName?.startsWith("!!"))
        tagName = defaultTagPrefix + tagName.slice(2);
      let tagObj = findTagObject(value, tagName, schema.tags);
      if (!tagObj) {
        if (value && typeof value.toJSON === "function") {
          value = value.toJSON();
        }
        if (!value || typeof value !== "object") {
          const node2 = new Scalar.Scalar(value);
          if (ref)
            ref.node = node2;
          return node2;
        }
        tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
      }
      if (onTagObj) {
        onTagObj(tagObj);
        delete ctx.onTagObj;
      }
      const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
      if (tagName)
        node.tag = tagName;
      else if (!tagObj.default)
        node.tag = tagObj.tag;
      if (ref)
        ref.node = node;
      return node;
    }
    exports.createNode = createNode;
  }
});

// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS({
  "node_modules/yaml/dist/nodes/Collection.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var identity = require_identity();
    var Node = require_Node();
    function collectionFromPath(schema, path32, value) {
      let v = value;
      for (let i = path32.length - 1; i >= 0; --i) {
        const k = path32[i];
        if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
          const a = [];
          a[k] = v;
          v = a;
        } else {
          v = /* @__PURE__ */ new Map([[k, v]]);
        }
      }
      return createNode.createNode(v, void 0, {
        aliasDuplicateObjects: false,
        keepUndefined: false,
        onAnchor: () => {
          throw new Error("This should not happen, please report a bug.");
        },
        schema,
        sourceObjects: /* @__PURE__ */ new Map()
      });
    }
    var isEmptyPath = (path32) => path32 == null || typeof path32 === "object" && !!path32[Symbol.iterator]().next().done;
    var Collection = class extends Node.NodeBase {
      constructor(type, schema) {
        super(type);
        Object.defineProperty(this, "schema", {
          value: schema,
          configurable: true,
          enumerable: false,
          writable: true
        });
      }
      /**
       * Create a copy of this collection.
       *
       * @param schema - If defined, overwrites the original's schema
       */
      clone(schema) {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (schema)
          copy.schema = schema;
        copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /**
       * Adds a value to the collection. For `!!map` and `!!omap` the value must
       * be a Pair instance or a `{ key, value }` object, which may not have a key
       * that already exists in the map.
       */
      addIn(path32, value) {
        if (isEmptyPath(path32))
          this.add(value);
        else {
          const [key, ...rest] = path32;
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.addIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
      /**
       * Removes a value from the collection.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path32) {
        const [key, ...rest] = path32;
        if (rest.length === 0)
          return this.delete(key);
        const node = this.get(key, true);
        if (identity.isCollection(node))
          return node.deleteIn(rest);
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path32, keepScalar) {
        const [key, ...rest] = path32;
        const node = this.get(key, true);
        if (rest.length === 0)
          return !keepScalar && identity.isScalar(node) ? node.value : node;
        else
          return identity.isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
      }
      hasAllNullValues(allowScalar) {
        return this.items.every((node) => {
          if (!identity.isPair(node))
            return false;
          const n = node.value;
          return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
        });
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       */
      hasIn(path32) {
        const [key, ...rest] = path32;
        if (rest.length === 0)
          return this.has(key);
        const node = this.get(key, true);
        return identity.isCollection(node) ? node.hasIn(rest) : false;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path32, value) {
        const [key, ...rest] = path32;
        if (rest.length === 0) {
          this.set(key, value);
        } else {
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.setIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
    };
    exports.Collection = Collection;
    exports.collectionFromPath = collectionFromPath;
    exports.isEmptyPath = isEmptyPath;
  }
});

// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyComment.js"(exports) {
    "use strict";
    var stringifyComment = (str2) => str2.replace(/^(?!$)(?: $)?/gm, "#");
    function indentComment(comment, indent) {
      if (/^\n+$/.test(comment))
        return comment.substring(1);
      return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
    }
    var lineComment = (str2, indent, comment) => str2.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str2.endsWith(" ") ? "" : " ") + comment;
    exports.indentComment = indentComment;
    exports.lineComment = lineComment;
    exports.stringifyComment = stringifyComment;
  }
});

// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS({
  "node_modules/yaml/dist/stringify/foldFlowLines.js"(exports) {
    "use strict";
    var FOLD_FLOW = "flow";
    var FOLD_BLOCK = "block";
    var FOLD_QUOTED = "quoted";
    function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
      if (!lineWidth || lineWidth < 0)
        return text;
      if (lineWidth < minContentWidth)
        minContentWidth = 0;
      const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
      if (text.length <= endStep)
        return text;
      const folds = [];
      const escapedFolds = {};
      let end = lineWidth - indent.length;
      if (typeof indentAtStart === "number") {
        if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
          folds.push(0);
        else
          end = lineWidth - indentAtStart;
      }
      let split2 = void 0;
      let prev = void 0;
      let overflow = false;
      let i = -1;
      let escStart = -1;
      let escEnd = -1;
      if (mode === FOLD_BLOCK) {
        i = consumeMoreIndentedLines(text, i, indent.length);
        if (i !== -1)
          end = i + endStep;
      }
      for (let ch; ch = text[i += 1]; ) {
        if (mode === FOLD_QUOTED && ch === "\\") {
          escStart = i;
          switch (text[i + 1]) {
            case "x":
              i += 3;
              break;
            case "u":
              i += 5;
              break;
            case "U":
              i += 9;
              break;
            default:
              i += 1;
          }
          escEnd = i;
        }
        if (ch === "\n") {
          if (mode === FOLD_BLOCK)
            i = consumeMoreIndentedLines(text, i, indent.length);
          end = i + indent.length + endStep;
          split2 = void 0;
        } else {
          if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
            const next = text[i + 1];
            if (next && next !== " " && next !== "\n" && next !== "	")
              split2 = i;
          }
          if (i >= end) {
            if (split2) {
              folds.push(split2);
              end = split2 + endStep;
              split2 = void 0;
            } else if (mode === FOLD_QUOTED) {
              while (prev === " " || prev === "	") {
                prev = ch;
                ch = text[i += 1];
                overflow = true;
              }
              const j = i > escEnd + 1 ? i - 2 : escStart - 1;
              if (escapedFolds[j])
                return text;
              folds.push(j);
              escapedFolds[j] = true;
              end = j + endStep;
              split2 = void 0;
            } else {
              overflow = true;
            }
          }
        }
        prev = ch;
      }
      if (overflow && onOverflow)
        onOverflow();
      if (folds.length === 0)
        return text;
      if (onFold)
        onFold();
      let res = text.slice(0, folds[0]);
      for (let i2 = 0; i2 < folds.length; ++i2) {
        const fold = folds[i2];
        const end2 = folds[i2 + 1] || text.length;
        if (fold === 0)
          res = `
${indent}${text.slice(0, end2)}`;
        else {
          if (mode === FOLD_QUOTED && escapedFolds[fold])
            res += `${text[fold]}\\`;
          res += `
${indent}${text.slice(fold + 1, end2)}`;
        }
      }
      return res;
    }
    function consumeMoreIndentedLines(text, i, indent) {
      let end = i;
      let start = i + 1;
      let ch = text[start];
      while (ch === " " || ch === "	") {
        if (i < start + indent) {
          ch = text[++i];
        } else {
          do {
            ch = text[++i];
          } while (ch && ch !== "\n");
          end = i;
          start = i + 1;
          ch = text[start];
        }
      }
      return end;
    }
    exports.FOLD_BLOCK = FOLD_BLOCK;
    exports.FOLD_FLOW = FOLD_FLOW;
    exports.FOLD_QUOTED = FOLD_QUOTED;
    exports.foldFlowLines = foldFlowLines;
  }
});

// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyString.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var foldFlowLines = require_foldFlowLines();
    var getFoldOptions = (ctx, isBlock) => ({
      indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
      lineWidth: ctx.options.lineWidth,
      minContentWidth: ctx.options.minContentWidth
    });
    var containsDocumentMarker = (str2) => /^(%|---|\.\.\.)/m.test(str2);
    function lineLengthOverLimit(str2, lineWidth, indentLength) {
      if (!lineWidth || lineWidth < 0)
        return false;
      const limit = lineWidth - indentLength;
      const strLen = str2.length;
      if (strLen <= limit)
        return false;
      for (let i = 0, start = 0; i < strLen; ++i) {
        if (str2[i] === "\n") {
          if (i - start > limit)
            return true;
          start = i + 1;
          if (strLen - start <= limit)
            return false;
        }
      }
      return true;
    }
    function doubleQuotedString(value, ctx) {
      const json = JSON.stringify(value);
      if (ctx.options.doubleQuotedAsJSON)
        return json;
      const { implicitKey } = ctx;
      const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      let str2 = "";
      let start = 0;
      for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
        if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
          str2 += json.slice(start, i) + "\\ ";
          i += 1;
          start = i;
          ch = "\\";
        }
        if (ch === "\\")
          switch (json[i + 1]) {
            case "u":
              {
                str2 += json.slice(start, i);
                const code2 = json.substr(i + 2, 4);
                switch (code2) {
                  case "0000":
                    str2 += "\\0";
                    break;
                  case "0007":
                    str2 += "\\a";
                    break;
                  case "000b":
                    str2 += "\\v";
                    break;
                  case "001b":
                    str2 += "\\e";
                    break;
                  case "0085":
                    str2 += "\\N";
                    break;
                  case "00a0":
                    str2 += "\\_";
                    break;
                  case "2028":
                    str2 += "\\L";
                    break;
                  case "2029":
                    str2 += "\\P";
                    break;
                  default:
                    if (code2.substr(0, 2) === "00")
                      str2 += "\\x" + code2.substr(2);
                    else
                      str2 += json.substr(i, 6);
                }
                i += 5;
                start = i + 1;
              }
              break;
            case "n":
              if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
                i += 1;
              } else {
                str2 += json.slice(start, i) + "\n\n";
                while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
                  str2 += "\n";
                  i += 2;
                }
                str2 += indent;
                if (json[i + 2] === " ")
                  str2 += "\\";
                i += 1;
                start = i + 1;
              }
              break;
            default:
              i += 1;
          }
      }
      str2 = start ? str2 + json.slice(start) : json;
      return implicitKey ? str2 : foldFlowLines.foldFlowLines(str2, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
    }
    function singleQuotedString(value, ctx) {
      if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
        return doubleQuotedString(value, ctx);
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
      return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function quotedString(value, ctx) {
      const { singleQuote } = ctx.options;
      let qs;
      if (singleQuote === false)
        qs = doubleQuotedString;
      else {
        const hasDouble = value.includes('"');
        const hasSingle = value.includes("'");
        if (hasDouble && !hasSingle)
          qs = singleQuotedString;
        else if (hasSingle && !hasDouble)
          qs = doubleQuotedString;
        else
          qs = singleQuote ? singleQuotedString : doubleQuotedString;
      }
      return qs(value, ctx);
    }
    var blockEndNewlines;
    try {
      blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
    } catch {
      blockEndNewlines = /\n+(?!\n|$)/g;
    }
    function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
      const { blockQuote, commentString, lineWidth } = ctx.options;
      if (!blockQuote || /\n[\t ]+$/.test(value)) {
        return quotedString(value, ctx);
      }
      const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
      const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
      if (!value)
        return literal ? "|\n" : ">\n";
      let chomp;
      let endStart;
      for (endStart = value.length; endStart > 0; --endStart) {
        const ch = value[endStart - 1];
        if (ch !== "\n" && ch !== "	" && ch !== " ")
          break;
      }
      let end = value.substring(endStart);
      const endNlPos = end.indexOf("\n");
      if (endNlPos === -1) {
        chomp = "-";
      } else if (value === end || endNlPos !== end.length - 1) {
        chomp = "+";
        if (onChompKeep)
          onChompKeep();
      } else {
        chomp = "";
      }
      if (end) {
        value = value.slice(0, -end.length);
        if (end[end.length - 1] === "\n")
          end = end.slice(0, -1);
        end = end.replace(blockEndNewlines, `$&${indent}`);
      }
      let startWithSpace = false;
      let startEnd;
      let startNlPos = -1;
      for (startEnd = 0; startEnd < value.length; ++startEnd) {
        const ch = value[startEnd];
        if (ch === " ")
          startWithSpace = true;
        else if (ch === "\n")
          startNlPos = startEnd;
        else
          break;
      }
      let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
      if (start) {
        value = value.substring(start.length);
        start = start.replace(/\n+/g, `$&${indent}`);
      }
      const indentSize = indent ? "2" : "1";
      let header = (startWithSpace ? indentSize : "") + chomp;
      if (comment) {
        header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
        if (onComment)
          onComment();
      }
      if (!literal) {
        const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
        let literalFallback = false;
        const foldOptions = getFoldOptions(ctx, true);
        if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
          foldOptions.onOverflow = () => {
            literalFallback = true;
          };
        }
        const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
        if (!literalFallback)
          return `>${header}
${indent}${body}`;
      }
      value = value.replace(/\n+/g, `$&${indent}`);
      return `|${header}
${indent}${start}${value}${end}`;
    }
    function plainString(item, ctx, onComment, onChompKeep) {
      const { type, value } = item;
      const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
      if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
        return quotedString(value, ctx);
      }
      if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
        return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
      }
      if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\n")) {
        return blockString(item, ctx, onComment, onChompKeep);
      }
      if (containsDocumentMarker(value)) {
        if (indent === "") {
          ctx.forceBlockIndent = true;
          return blockString(item, ctx, onComment, onChompKeep);
        } else if (implicitKey && indent === indentStep) {
          return quotedString(value, ctx);
        }
      }
      const str2 = value.replace(/\n+/g, `$&
${indent}`);
      if (actualString) {
        const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str2);
        const { compat, tags } = ctx.doc.schema;
        if (tags.some(test) || compat?.some(test))
          return quotedString(value, ctx);
      }
      return implicitKey ? str2 : foldFlowLines.foldFlowLines(str2, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function stringifyString(item, ctx, onComment, onChompKeep) {
      const { implicitKey, inFlow } = ctx;
      const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
      let { type } = item;
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
          type = Scalar.Scalar.QUOTE_DOUBLE;
      }
      const _stringify = (_type) => {
        switch (_type) {
          case Scalar.Scalar.BLOCK_FOLDED:
          case Scalar.Scalar.BLOCK_LITERAL:
            return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
          case Scalar.Scalar.QUOTE_DOUBLE:
            return doubleQuotedString(ss.value, ctx);
          case Scalar.Scalar.QUOTE_SINGLE:
            return singleQuotedString(ss.value, ctx);
          case Scalar.Scalar.PLAIN:
            return plainString(ss, ctx, onComment, onChompKeep);
          default:
            return null;
        }
      };
      let res = _stringify(type);
      if (res === null) {
        const { defaultKeyType, defaultStringType } = ctx.options;
        const t = implicitKey && defaultKeyType || defaultStringType;
        res = _stringify(t);
        if (res === null)
          throw new Error(`Unsupported default string type ${t}`);
      }
      return res;
    }
    exports.stringifyString = stringifyString;
  }
});

// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS({
  "node_modules/yaml/dist/stringify/stringify.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var identity = require_identity();
    var stringifyComment = require_stringifyComment();
    var stringifyString = require_stringifyString();
    function createStringifyContext(doc, options) {
      const opt = Object.assign({
        blockQuote: true,
        commentString: stringifyComment.stringifyComment,
        defaultKeyType: null,
        defaultStringType: "PLAIN",
        directives: null,
        doubleQuotedAsJSON: false,
        doubleQuotedMinMultiLineLength: 40,
        falseStr: "false",
        flowCollectionPadding: true,
        indentSeq: true,
        lineWidth: 80,
        minContentWidth: 20,
        nullStr: "null",
        simpleKeys: false,
        singleQuote: null,
        trailingComma: false,
        trueStr: "true",
        verifyAliasOrder: true
      }, doc.schema.toStringOptions, options);
      let inFlow;
      switch (opt.collectionStyle) {
        case "block":
          inFlow = false;
          break;
        case "flow":
          inFlow = true;
          break;
        default:
          inFlow = null;
      }
      return {
        anchors: /* @__PURE__ */ new Set(),
        doc,
        flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
        indent: "",
        indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
        inFlow,
        options: opt
      };
    }
    function getTagObject(tags, item) {
      if (item.tag) {
        const match = tags.filter((t) => t.tag === item.tag);
        if (match.length > 0)
          return match.find((t) => t.format === item.format) ?? match[0];
      }
      let tagObj = void 0;
      let obj;
      if (identity.isScalar(item)) {
        obj = item.value;
        let match = tags.filter((t) => t.identify?.(obj));
        if (match.length > 1) {
          const testMatch = match.filter((t) => t.test);
          if (testMatch.length > 0)
            match = testMatch;
        }
        tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
      } else {
        obj = item;
        tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
      }
      if (!tagObj) {
        const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
        throw new Error(`Tag not resolved for ${name} value`);
      }
      return tagObj;
    }
    function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
      if (!doc.directives)
        return "";
      const props = [];
      const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
      if (anchor && anchors.anchorIsValid(anchor)) {
        anchors$1.add(anchor);
        props.push(`&${anchor}`);
      }
      const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
      if (tag)
        props.push(doc.directives.tagString(tag));
      return props.join(" ");
    }
    function stringify(item, ctx, onComment, onChompKeep) {
      if (identity.isPair(item))
        return item.toString(ctx, onComment, onChompKeep);
      if (identity.isAlias(item)) {
        if (ctx.doc.directives)
          return item.toString(ctx);
        if (ctx.resolvedAliases?.has(item)) {
          throw new TypeError(`Cannot stringify circular structure without alias nodes`);
        } else {
          if (ctx.resolvedAliases)
            ctx.resolvedAliases.add(item);
          else
            ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
          item = item.resolve(ctx.doc);
        }
      }
      let tagObj = void 0;
      const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
      tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
      const props = stringifyProps(node, tagObj, ctx);
      if (props.length > 0)
        ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
      const str2 = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
      if (!props)
        return str2;
      return identity.isScalar(node) || str2[0] === "{" || str2[0] === "[" ? `${props} ${str2}` : `${props}
${ctx.indent}${str2}`;
    }
    exports.createStringifyContext = createStringifyContext;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyPair.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
      const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
      let keyComment = identity.isNode(key) && key.comment || null;
      if (simpleKeys) {
        if (keyComment) {
          throw new Error("With simple keys, key nodes cannot have comments");
        }
        if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
          const msg = "With simple keys, collection cannot be used as a key value";
          throw new Error(msg);
        }
      }
      let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
      ctx = Object.assign({}, ctx, {
        allNullValues: false,
        implicitKey: !explicitKey && (simpleKeys || !allNullValues),
        indent: indent + indentStep
      });
      let keyCommentDone = false;
      let chompKeep = false;
      let str2 = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
      if (!explicitKey && !ctx.inFlow && str2.length > 1024) {
        if (simpleKeys)
          throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
        explicitKey = true;
      }
      if (ctx.inFlow) {
        if (allNullValues || value == null) {
          if (keyCommentDone && onComment)
            onComment();
          return str2 === "" ? "?" : explicitKey ? `? ${str2}` : str2;
        }
      } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
        str2 = `? ${str2}`;
        if (keyComment && !keyCommentDone) {
          str2 += stringifyComment.lineComment(str2, ctx.indent, commentString(keyComment));
        } else if (chompKeep && onChompKeep)
          onChompKeep();
        return str2;
      }
      if (keyCommentDone)
        keyComment = null;
      if (explicitKey) {
        if (keyComment)
          str2 += stringifyComment.lineComment(str2, ctx.indent, commentString(keyComment));
        str2 = `? ${str2}
${indent}:`;
      } else {
        str2 = `${str2}:`;
        if (keyComment)
          str2 += stringifyComment.lineComment(str2, ctx.indent, commentString(keyComment));
      }
      let vsb, vcb, valueComment;
      if (identity.isNode(value)) {
        vsb = !!value.spaceBefore;
        vcb = value.commentBefore;
        valueComment = value.comment;
      } else {
        vsb = false;
        vcb = null;
        valueComment = null;
        if (value && typeof value === "object")
          value = doc.createNode(value);
      }
      ctx.implicitKey = false;
      if (!explicitKey && !keyComment && identity.isScalar(value))
        ctx.indentAtStart = str2.length + 1;
      chompKeep = false;
      if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
        ctx.indent = ctx.indent.substring(2);
      }
      let valueCommentDone = false;
      const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
      let ws = " ";
      if (keyComment || vsb || vcb) {
        ws = vsb ? "\n" : "";
        if (vcb) {
          const cs = commentString(vcb);
          ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
        }
        if (valueStr === "" && !ctx.inFlow) {
          if (ws === "\n" && valueComment)
            ws = "\n\n";
        } else {
          ws += `
${ctx.indent}`;
        }
      } else if (!explicitKey && identity.isCollection(value)) {
        const vs0 = valueStr[0];
        const nl0 = valueStr.indexOf("\n");
        const hasNewline = nl0 !== -1;
        const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
        if (hasNewline || !flow) {
          let hasPropsLine = false;
          if (hasNewline && (vs0 === "&" || vs0 === "!")) {
            let sp0 = valueStr.indexOf(" ");
            if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
              sp0 = valueStr.indexOf(" ", sp0 + 1);
            }
            if (sp0 === -1 || nl0 < sp0)
              hasPropsLine = true;
          }
          if (!hasPropsLine)
            ws = `
${ctx.indent}`;
        }
      } else if (valueStr === "" || valueStr[0] === "\n") {
        ws = "";
      }
      str2 += ws + valueStr;
      if (ctx.inFlow) {
        if (valueCommentDone && onComment)
          onComment();
      } else if (valueComment && !valueCommentDone) {
        str2 += stringifyComment.lineComment(str2, ctx.indent, commentString(valueComment));
      } else if (chompKeep && onChompKeep) {
        onChompKeep();
      }
      return str2;
    }
    exports.stringifyPair = stringifyPair;
  }
});

// node_modules/yaml/dist/log.js
var require_log = __commonJS({
  "node_modules/yaml/dist/log.js"(exports) {
    "use strict";
    var node_process = __require("process");
    function debug(logLevel, ...messages) {
      if (logLevel === "debug")
        console.log(...messages);
    }
    function warn(logLevel, warning) {
      if (logLevel === "debug" || logLevel === "warn") {
        if (typeof node_process.emitWarning === "function")
          node_process.emitWarning(warning);
        else
          console.warn(warning);
      }
    }
    exports.debug = debug;
    exports.warn = warn;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/merge.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var MERGE_KEY = "<<";
    var merge = {
      identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
      default: "key",
      tag: "tag:yaml.org,2002:merge",
      test: /^<<$/,
      resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
        addToJSMap: addMergeToJSMap
      }),
      stringify: () => MERGE_KEY
    };
    var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
    function addMergeToJSMap(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (identity.isSeq(source))
        for (const it of source.items)
          mergeValue(ctx, map, it);
      else if (Array.isArray(source))
        for (const it of source)
          mergeValue(ctx, map, it);
      else
        mergeValue(ctx, map, source);
    }
    function mergeValue(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (!identity.isMap(source))
        throw new Error("Merge sources must be maps or map aliases");
      const srcMap = source.toJSON(null, ctx, Map);
      for (const [key, value2] of srcMap) {
        if (map instanceof Map) {
          if (!map.has(key))
            map.set(key, value2);
        } else if (map instanceof Set) {
          map.add(key);
        } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
          Object.defineProperty(map, key, {
            value: value2,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      }
      return map;
    }
    function resolveAliasValue(ctx, value) {
      return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
    }
    exports.addMergeToJSMap = addMergeToJSMap;
    exports.isMergeKey = isMergeKey;
    exports.merge = merge;
  }
});

// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS({
  "node_modules/yaml/dist/nodes/addPairToJSMap.js"(exports) {
    "use strict";
    var log = require_log();
    var merge = require_merge();
    var stringify = require_stringify();
    var identity = require_identity();
    var toJS = require_toJS();
    function addPairToJSMap(ctx, map, { key, value }) {
      if (identity.isNode(key) && key.addToJSMap)
        key.addToJSMap(ctx, map, value);
      else if (merge.isMergeKey(ctx, key))
        merge.addMergeToJSMap(ctx, map, value);
      else {
        const jsKey = toJS.toJS(key, "", ctx);
        if (map instanceof Map) {
          map.set(jsKey, toJS.toJS(value, jsKey, ctx));
        } else if (map instanceof Set) {
          map.add(jsKey);
        } else {
          const stringKey = stringifyKey(key, jsKey, ctx);
          const jsValue = toJS.toJS(value, stringKey, ctx);
          if (stringKey in map)
            Object.defineProperty(map, stringKey, {
              value: jsValue,
              writable: true,
              enumerable: true,
              configurable: true
            });
          else
            map[stringKey] = jsValue;
        }
      }
      return map;
    }
    function stringifyKey(key, jsKey, ctx) {
      if (jsKey === null)
        return "";
      if (typeof jsKey !== "object")
        return String(jsKey);
      if (identity.isNode(key) && ctx?.doc) {
        const strCtx = stringify.createStringifyContext(ctx.doc, {});
        strCtx.anchors = /* @__PURE__ */ new Set();
        for (const node of ctx.anchors.keys())
          strCtx.anchors.add(node.anchor);
        strCtx.inFlow = true;
        strCtx.inStringifyKey = true;
        const strKey = key.toString(strCtx);
        if (!ctx.mapKeyWarned) {
          let jsonStr = JSON.stringify(strKey);
          if (jsonStr.length > 40)
            jsonStr = jsonStr.substring(0, 36) + '..."';
          log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
          ctx.mapKeyWarned = true;
        }
        return strKey;
      }
      return JSON.stringify(jsKey);
    }
    exports.addPairToJSMap = addPairToJSMap;
  }
});

// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS({
  "node_modules/yaml/dist/nodes/Pair.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyPair = require_stringifyPair();
    var addPairToJSMap = require_addPairToJSMap();
    var identity = require_identity();
    function createPair(key, value, ctx) {
      const k = createNode.createNode(key, void 0, ctx);
      const v = createNode.createNode(value, void 0, ctx);
      return new Pair(k, v);
    }
    var Pair = class _Pair {
      constructor(key, value = null) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
        this.key = key;
        this.value = value;
      }
      clone(schema) {
        let { key, value } = this;
        if (identity.isNode(key))
          key = key.clone(schema);
        if (identity.isNode(value))
          value = value.clone(schema);
        return new _Pair(key, value);
      }
      toJSON(_, ctx) {
        const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        return addPairToJSMap.addPairToJSMap(ctx, pair, this);
      }
      toString(ctx, onComment, onChompKeep) {
        return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
      }
    };
    exports.Pair = Pair;
    exports.createPair = createPair;
  }
});

// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyCollection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyCollection(collection, ctx, options) {
      const flow = ctx.inFlow ?? collection.flow;
      const stringify2 = flow ? stringifyFlowCollection : stringifyBlockCollection;
      return stringify2(collection, ctx, options);
    }
    function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
      const { indent, options: { commentString } } = ctx;
      const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
      let chompKeep = false;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment2 = null;
        if (identity.isNode(item)) {
          if (!chompKeep && item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
          if (item.comment)
            comment2 = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (!chompKeep && ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
          }
        }
        chompKeep = false;
        let str3 = stringify.stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
        if (comment2)
          str3 += stringifyComment.lineComment(str3, itemIndent, commentString(comment2));
        if (chompKeep && comment2)
          chompKeep = false;
        lines.push(blockItemPrefix + str3);
      }
      let str2;
      if (lines.length === 0) {
        str2 = flowChars.start + flowChars.end;
      } else {
        str2 = lines[0];
        for (let i = 1; i < lines.length; ++i) {
          const line = lines[i];
          str2 += line ? `
${indent}${line}` : "\n";
        }
      }
      if (comment) {
        str2 += "\n" + stringifyComment.indentComment(commentString(comment), indent);
        if (onComment)
          onComment();
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str2;
    }
    function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
      const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
      itemIndent += indentStep;
      const itemCtx = Object.assign({}, ctx, {
        indent: itemIndent,
        inFlow: true,
        type: null
      });
      let reqNewline = false;
      let linesAtValue = 0;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment = null;
        if (identity.isNode(item)) {
          if (item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, false);
          if (item.comment)
            comment = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, false);
            if (ik.comment)
              reqNewline = true;
          }
          const iv = identity.isNode(item.value) ? item.value : null;
          if (iv) {
            if (iv.comment)
              comment = iv.comment;
            if (iv.commentBefore)
              reqNewline = true;
          } else if (item.value == null && ik?.comment) {
            comment = ik.comment;
          }
        }
        if (comment)
          reqNewline = true;
        let str2 = stringify.stringify(item, itemCtx, () => comment = null);
        reqNewline || (reqNewline = lines.length > linesAtValue || str2.includes("\n"));
        if (i < items.length - 1) {
          str2 += ",";
        } else if (ctx.options.trailingComma) {
          if (ctx.options.lineWidth > 0) {
            reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str2.length + 2) > ctx.options.lineWidth);
          }
          if (reqNewline) {
            str2 += ",";
          }
        }
        if (comment)
          str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment));
        lines.push(str2);
        linesAtValue = lines.length;
      }
      const { start, end } = flowChars;
      if (lines.length === 0) {
        return start + end;
      } else {
        if (!reqNewline) {
          const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
          reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
        }
        if (reqNewline) {
          let str2 = start;
          for (const line of lines)
            str2 += line ? `
${indentStep}${indent}${line}` : "\n";
          return `${str2}
${indent}${end}`;
        } else {
          return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
        }
      }
    }
    function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
      if (comment && chompKeep)
        comment = comment.replace(/^\n+/, "");
      if (comment) {
        const ic = stringifyComment.indentComment(commentString(comment), indent);
        lines.push(ic.trimStart());
      }
    }
    exports.stringifyCollection = stringifyCollection;
  }
});

// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLMap.js"(exports) {
    "use strict";
    var stringifyCollection = require_stringifyCollection();
    var addPairToJSMap = require_addPairToJSMap();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    function findPair(items, key) {
      const k = identity.isScalar(key) ? key.value : key;
      for (const it of items) {
        if (identity.isPair(it)) {
          if (it.key === key || it.key === k)
            return it;
          if (identity.isScalar(it.key) && it.key.value === k)
            return it;
        }
      }
      return void 0;
    }
    var YAMLMap = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:map";
      }
      constructor(schema) {
        super(identity.MAP, schema);
        this.items = [];
      }
      /**
       * A generic collection parsing method that can be extended
       * to other node classes that inherit from YAMLMap
       */
      static from(schema, obj, ctx) {
        const { keepUndefined, replacer } = ctx;
        const map = new this(schema);
        const add = (key, value) => {
          if (typeof replacer === "function")
            value = replacer.call(obj, key, value);
          else if (Array.isArray(replacer) && !replacer.includes(key))
            return;
          if (value !== void 0 || keepUndefined)
            map.items.push(Pair.createPair(key, value, ctx));
        };
        if (obj instanceof Map) {
          for (const [key, value] of obj)
            add(key, value);
        } else if (obj && typeof obj === "object") {
          for (const key of Object.keys(obj))
            add(key, obj[key]);
        }
        if (typeof schema.sortMapEntries === "function") {
          map.items.sort(schema.sortMapEntries);
        }
        return map;
      }
      /**
       * Adds a value to the collection.
       *
       * @param overwrite - If not set `true`, using a key that is already in the
       *   collection will throw. Otherwise, overwrites the previous value.
       */
      add(pair, overwrite) {
        let _pair;
        if (identity.isPair(pair))
          _pair = pair;
        else if (!pair || typeof pair !== "object" || !("key" in pair)) {
          _pair = new Pair.Pair(pair, pair?.value);
        } else
          _pair = new Pair.Pair(pair.key, pair.value);
        const prev = findPair(this.items, _pair.key);
        const sortEntries = this.schema?.sortMapEntries;
        if (prev) {
          if (!overwrite)
            throw new Error(`Key ${_pair.key} already set`);
          if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
            prev.value.value = _pair.value;
          else
            prev.value = _pair.value;
        } else if (sortEntries) {
          const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
          if (i === -1)
            this.items.push(_pair);
          else
            this.items.splice(i, 0, _pair);
        } else {
          this.items.push(_pair);
        }
      }
      delete(key) {
        const it = findPair(this.items, key);
        if (!it)
          return false;
        const del = this.items.splice(this.items.indexOf(it), 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const it = findPair(this.items, key);
        const node = it?.value;
        return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? void 0;
      }
      has(key) {
        return !!findPair(this.items, key);
      }
      set(key, value) {
        this.add(new Pair.Pair(key, value), true);
      }
      /**
       * @param ctx - Conversion context, originally set in Document#toJS()
       * @param {Class} Type - If set, forces the returned collection type
       * @returns Instance of Type, Map, or Object
       */
      toJSON(_, ctx, Type) {
        const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const item of this.items)
          addPairToJSMap.addPairToJSMap(ctx, map, item);
        return map;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        for (const item of this.items) {
          if (!identity.isPair(item))
            throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
        }
        if (!ctx.allNullValues && this.hasAllNullValues(false))
          ctx = Object.assign({}, ctx, { allNullValues: true });
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "",
          flowChars: { start: "{", end: "}" },
          itemIndent: ctx.indent || "",
          onChompKeep,
          onComment
        });
      }
    };
    exports.YAMLMap = YAMLMap;
    exports.findPair = findPair;
  }
});

// node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS({
  "node_modules/yaml/dist/schema/common/map.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLMap = require_YAMLMap();
    var map = {
      collection: "map",
      default: true,
      nodeClass: YAMLMap.YAMLMap,
      tag: "tag:yaml.org,2002:map",
      resolve(map2, onError) {
        if (!identity.isMap(map2))
          onError("Expected a mapping for this tag");
        return map2;
      },
      createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
    };
    exports.map = map;
  }
});

// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLSeq.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyCollection = require_stringifyCollection();
    var Collection = require_Collection();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var toJS = require_toJS();
    var YAMLSeq = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:seq";
      }
      constructor(schema) {
        super(identity.SEQ, schema);
        this.items = [];
      }
      add(value) {
        this.items.push(value);
      }
      /**
       * Removes a value from the collection.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       *
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return false;
        const del = this.items.splice(idx, 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return void 0;
        const it = this.items[idx];
        return !keepScalar && identity.isScalar(it) ? it.value : it;
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       */
      has(key) {
        const idx = asItemIndex(key);
        return typeof idx === "number" && idx < this.items.length;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       *
       * If `key` does not contain a representation of an integer, this will throw.
       * It may be wrapped in a `Scalar`.
       */
      set(key, value) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          throw new Error(`Expected a valid index, not ${key}.`);
        const prev = this.items[idx];
        if (identity.isScalar(prev) && Scalar.isScalarValue(value))
          prev.value = value;
        else
          this.items[idx] = value;
      }
      toJSON(_, ctx) {
        const seq = [];
        if (ctx?.onCreate)
          ctx.onCreate(seq);
        let i = 0;
        for (const item of this.items)
          seq.push(toJS.toJS(item, String(i++), ctx));
        return seq;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "- ",
          flowChars: { start: "[", end: "]" },
          itemIndent: (ctx.indent || "") + "  ",
          onChompKeep,
          onComment
        });
      }
      static from(schema, obj, ctx) {
        const { replacer } = ctx;
        const seq = new this(schema);
        if (obj && Symbol.iterator in Object(obj)) {
          let i = 0;
          for (let it of obj) {
            if (typeof replacer === "function") {
              const key = obj instanceof Set ? it : String(i++);
              it = replacer.call(obj, key, it);
            }
            seq.items.push(createNode.createNode(it, void 0, ctx));
          }
        }
        return seq;
      }
    };
    function asItemIndex(key) {
      let idx = identity.isScalar(key) ? key.value : key;
      if (idx && typeof idx === "string")
        idx = Number(idx);
      return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
    }
    exports.YAMLSeq = YAMLSeq;
  }
});

// node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS({
  "node_modules/yaml/dist/schema/common/seq.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLSeq = require_YAMLSeq();
    var seq = {
      collection: "seq",
      default: true,
      nodeClass: YAMLSeq.YAMLSeq,
      tag: "tag:yaml.org,2002:seq",
      resolve(seq2, onError) {
        if (!identity.isSeq(seq2))
          onError("Expected a sequence for this tag");
        return seq2;
      },
      createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
    };
    exports.seq = seq;
  }
});

// node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS({
  "node_modules/yaml/dist/schema/common/string.js"(exports) {
    "use strict";
    var stringifyString = require_stringifyString();
    var string = {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str2) => str2,
      stringify(item, ctx, onComment, onChompKeep) {
        ctx = Object.assign({ actualString: true }, ctx);
        return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
      }
    };
    exports.string = string;
  }
});

// node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS({
  "node_modules/yaml/dist/schema/common/null.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var nullTag = {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^(?:~|[Nn]ull|NULL)?$/,
      resolve: () => new Scalar.Scalar(null),
      stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
    };
    exports.nullTag = nullTag;
  }
});

// node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS({
  "node_modules/yaml/dist/schema/core/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var boolTag = {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
      resolve: (str2) => new Scalar.Scalar(str2[0] === "t" || str2[0] === "T"),
      stringify({ source, value }, ctx) {
        if (source && boolTag.test.test(source)) {
          const sv = source[0] === "t" || source[0] === "T";
          if (value === sv)
            return source;
        }
        return value ? ctx.options.trueStr : ctx.options.falseStr;
      }
    };
    exports.boolTag = boolTag;
  }
});

// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyNumber.js"(exports) {
    "use strict";
    function stringifyNumber({ format, minFractionDigits, tag, value }) {
      if (typeof value === "bigint")
        return String(value);
      const num = typeof value === "number" ? value : Number(value);
      if (!isFinite(num))
        return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
      let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
      if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
        let i = n.indexOf(".");
        if (i < 0) {
          i = n.length;
          n += ".";
        }
        let d = minFractionDigits - (n.length - i - 1);
        while (d-- > 0)
          n += "0";
      }
      return n;
    }
    exports.stringifyNumber = stringifyNumber;
  }
});

// node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS({
  "node_modules/yaml/dist/schema/core/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str2) => str2.slice(-3).toLowerCase() === "nan" ? NaN : str2[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
      resolve: (str2) => parseFloat(str2),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
      resolve(str2) {
        const node = new Scalar.Scalar(parseFloat(str2));
        const dot = str2.indexOf(".");
        if (dot !== -1 && str2[str2.length - 1] === "0")
          node.minFractionDigits = str2.length - dot - 1;
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS({
  "node_modules/yaml/dist/schema/core/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    var intResolve = (str2, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str2) : parseInt(str2.substring(offset), radix);
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value) && value >= 0)
        return prefix + value.toString(radix);
      return stringifyNumber.stringifyNumber(node);
    }
    var intOct = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^0o[0-7]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 2, 8, opt),
      stringify: (node) => intStringify(node, 8, "0o")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^0x[0-9a-fA-F]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS({
  "node_modules/yaml/dist/schema/core/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.boolTag,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS({
  "node_modules/yaml/dist/schema/json/schema.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var map = require_map();
    var seq = require_seq();
    function intIdentify(value) {
      return typeof value === "bigint" || Number.isInteger(value);
    }
    var stringifyJSON = ({ value }) => JSON.stringify(value);
    var jsonScalars = [
      {
        identify: (value) => typeof value === "string",
        default: true,
        tag: "tag:yaml.org,2002:str",
        resolve: (str2) => str2,
        stringify: stringifyJSON
      },
      {
        identify: (value) => value == null,
        createNode: () => new Scalar.Scalar(null),
        default: true,
        tag: "tag:yaml.org,2002:null",
        test: /^null$/,
        resolve: () => null,
        stringify: stringifyJSON
      },
      {
        identify: (value) => typeof value === "boolean",
        default: true,
        tag: "tag:yaml.org,2002:bool",
        test: /^true$|^false$/,
        resolve: (str2) => str2 === "true",
        stringify: stringifyJSON
      },
      {
        identify: intIdentify,
        default: true,
        tag: "tag:yaml.org,2002:int",
        test: /^-?(?:0|[1-9][0-9]*)$/,
        resolve: (str2, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str2) : parseInt(str2, 10),
        stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
      },
      {
        identify: (value) => typeof value === "number",
        default: true,
        tag: "tag:yaml.org,2002:float",
        test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
        resolve: (str2) => parseFloat(str2),
        stringify: stringifyJSON
      }
    ];
    var jsonError = {
      default: true,
      tag: "",
      test: /^/,
      resolve(str2, onError) {
        onError(`Unresolved plain scalar ${JSON.stringify(str2)}`);
        return str2;
      }
    };
    var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/binary.js"(exports) {
    "use strict";
    var node_buffer = __require("buffer");
    var Scalar = require_Scalar();
    var stringifyString = require_stringifyString();
    var binary = {
      identify: (value) => value instanceof Uint8Array,
      // Buffer inherits from Uint8Array
      default: false,
      tag: "tag:yaml.org,2002:binary",
      /**
       * Returns a Buffer in node and an Uint8Array in browsers
       *
       * To use the resulting buffer as an image, you'll want to do something like:
       *
       *   const blob = new Blob([buffer], { type: 'image/jpeg' })
       *   document.querySelector('#photo').src = URL.createObjectURL(blob)
       */
      resolve(src, onError) {
        if (typeof node_buffer.Buffer === "function") {
          return node_buffer.Buffer.from(src, "base64");
        } else if (typeof atob === "function") {
          const str2 = atob(src.replace(/[\n\r]/g, ""));
          const buffer = new Uint8Array(str2.length);
          for (let i = 0; i < str2.length; ++i)
            buffer[i] = str2.charCodeAt(i);
          return buffer;
        } else {
          onError("This environment does not support reading binary tags; either Buffer or atob is required");
          return src;
        }
      },
      stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
        if (!value)
          return "";
        const buf = value;
        let str2;
        if (typeof node_buffer.Buffer === "function") {
          str2 = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
        } else if (typeof btoa === "function") {
          let s = "";
          for (let i = 0; i < buf.length; ++i)
            s += String.fromCharCode(buf[i]);
          str2 = btoa(s);
        } else {
          throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
        }
        type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
        if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
          const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
          const n = Math.ceil(str2.length / lineWidth);
          const lines = new Array(n);
          for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
            lines[i] = str2.substr(o, lineWidth);
          }
          str2 = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\n" : " ");
        }
        return stringifyString.stringifyString({ comment, type, value: str2 }, ctx, onComment, onChompKeep);
      }
    };
    exports.binary = binary;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/pairs.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLSeq = require_YAMLSeq();
    function resolvePairs(seq, onError) {
      if (identity.isSeq(seq)) {
        for (let i = 0; i < seq.items.length; ++i) {
          let item = seq.items[i];
          if (identity.isPair(item))
            continue;
          else if (identity.isMap(item)) {
            if (item.items.length > 1)
              onError("Each pair must have its own sequence indicator");
            const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
            if (item.commentBefore)
              pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
            if (item.comment) {
              const cn = pair.value ?? pair.key;
              cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
            }
            item = pair;
          }
          seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
        }
      } else
        onError("Expected a sequence for this tag");
      return seq;
    }
    function createPairs(schema, iterable, ctx) {
      const { replacer } = ctx;
      const pairs3 = new YAMLSeq.YAMLSeq(schema);
      pairs3.tag = "tag:yaml.org,2002:pairs";
      let i = 0;
      if (iterable && Symbol.iterator in Object(iterable))
        for (let it of iterable) {
          if (typeof replacer === "function")
            it = replacer.call(iterable, String(i++), it);
          let key, value;
          if (Array.isArray(it)) {
            if (it.length === 2) {
              key = it[0];
              value = it[1];
            } else
              throw new TypeError(`Expected [key, value] tuple: ${it}`);
          } else if (it && it instanceof Object) {
            const keys = Object.keys(it);
            if (keys.length === 1) {
              key = keys[0];
              value = it[key];
            } else {
              throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
            }
          } else {
            key = it;
          }
          pairs3.items.push(Pair.createPair(key, value, ctx));
        }
      return pairs3;
    }
    var pairs2 = {
      collection: "seq",
      default: false,
      tag: "tag:yaml.org,2002:pairs",
      resolve: resolvePairs,
      createNode: createPairs
    };
    exports.createPairs = createPairs;
    exports.pairs = pairs2;
    exports.resolvePairs = resolvePairs;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/omap.js"(exports) {
    "use strict";
    var identity = require_identity();
    var toJS = require_toJS();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var pairs2 = require_pairs();
    var YAMLOMap = class _YAMLOMap extends YAMLSeq.YAMLSeq {
      constructor() {
        super();
        this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
        this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
        this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
        this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
        this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
        this.tag = _YAMLOMap.tag;
      }
      /**
       * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
       * but TypeScript won't allow widening the signature of a child method.
       */
      toJSON(_, ctx) {
        if (!ctx)
          return super.toJSON(_);
        const map = /* @__PURE__ */ new Map();
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const pair of this.items) {
          let key, value;
          if (identity.isPair(pair)) {
            key = toJS.toJS(pair.key, "", ctx);
            value = toJS.toJS(pair.value, key, ctx);
          } else {
            key = toJS.toJS(pair, "", ctx);
          }
          if (map.has(key))
            throw new Error("Ordered maps must not include duplicate keys");
          map.set(key, value);
        }
        return map;
      }
      static from(schema, iterable, ctx) {
        const pairs$1 = pairs2.createPairs(schema, iterable, ctx);
        const omap2 = new this();
        omap2.items = pairs$1.items;
        return omap2;
      }
    };
    YAMLOMap.tag = "tag:yaml.org,2002:omap";
    var omap = {
      collection: "seq",
      identify: (value) => value instanceof Map,
      nodeClass: YAMLOMap,
      default: false,
      tag: "tag:yaml.org,2002:omap",
      resolve(seq, onError) {
        const pairs$1 = pairs2.resolvePairs(seq, onError);
        const seenKeys = [];
        for (const { key } of pairs$1.items) {
          if (identity.isScalar(key)) {
            if (seenKeys.includes(key.value)) {
              onError(`Ordered maps must not include duplicate keys: ${key.value}`);
            } else {
              seenKeys.push(key.value);
            }
          }
        }
        return Object.assign(new YAMLOMap(), pairs$1);
      },
      createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
    };
    exports.YAMLOMap = YAMLOMap;
    exports.omap = omap;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function boolStringify({ value, source }, ctx) {
      const boolObj = value ? trueTag : falseTag;
      if (source && boolObj.test.test(source))
        return source;
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
    var trueTag = {
      identify: (value) => value === true,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
      resolve: () => new Scalar.Scalar(true),
      stringify: boolStringify
    };
    var falseTag = {
      identify: (value) => value === false,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
      resolve: () => new Scalar.Scalar(false),
      stringify: boolStringify
    };
    exports.falseTag = falseTag;
    exports.trueTag = trueTag;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str2) => str2.slice(-3).toLowerCase() === "nan" ? NaN : str2[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
      resolve: (str2) => parseFloat(str2.replace(/_/g, "")),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
      resolve(str2) {
        const node = new Scalar.Scalar(parseFloat(str2.replace(/_/g, "")));
        const dot = str2.indexOf(".");
        if (dot !== -1) {
          const f = str2.substring(dot + 1).replace(/_/g, "");
          if (f[f.length - 1] === "0")
            node.minFractionDigits = f.length;
        }
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    function intResolve(str2, offset, radix, { intAsBigInt }) {
      const sign = str2[0];
      if (sign === "-" || sign === "+")
        offset += 1;
      str2 = str2.substring(offset).replace(/_/g, "");
      if (intAsBigInt) {
        switch (radix) {
          case 2:
            str2 = `0b${str2}`;
            break;
          case 8:
            str2 = `0o${str2}`;
            break;
          case 16:
            str2 = `0x${str2}`;
            break;
        }
        const n2 = BigInt(str2);
        return sign === "-" ? BigInt(-1) * n2 : n2;
      }
      const n = parseInt(str2, radix);
      return sign === "-" ? -1 * n : n;
    }
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value)) {
        const str2 = value.toString(radix);
        return value < 0 ? "-" + prefix + str2.substr(1) : prefix + str2;
      }
      return stringifyNumber.stringifyNumber(node);
    }
    var intBin = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "BIN",
      test: /^[-+]?0b[0-1_]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 2, 2, opt),
      stringify: (node) => intStringify(node, 2, "0b")
    };
    var intOct = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^[-+]?0[0-7_]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 1, 8, opt),
      stringify: (node) => intStringify(node, 8, "0")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9][0-9_]*$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^[-+]?0x[0-9a-fA-F_]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intBin = intBin;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/set.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSet = class _YAMLSet extends YAMLMap.YAMLMap {
      constructor(schema) {
        super(schema);
        this.tag = _YAMLSet.tag;
      }
      add(key) {
        let pair;
        if (identity.isPair(key))
          pair = key;
        else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
          pair = new Pair.Pair(key.key, null);
        else
          pair = new Pair.Pair(key, null);
        const prev = YAMLMap.findPair(this.items, pair.key);
        if (!prev)
          this.items.push(pair);
      }
      /**
       * If `keepPair` is `true`, returns the Pair matching `key`.
       * Otherwise, returns the value of that Pair's key.
       */
      get(key, keepPair) {
        const pair = YAMLMap.findPair(this.items, key);
        return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
      }
      set(key, value) {
        if (typeof value !== "boolean")
          throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
        const prev = YAMLMap.findPair(this.items, key);
        if (prev && !value) {
          this.items.splice(this.items.indexOf(prev), 1);
        } else if (!prev && value) {
          this.items.push(new Pair.Pair(key));
        }
      }
      toJSON(_, ctx) {
        return super.toJSON(_, ctx, Set);
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        if (this.hasAllNullValues(true))
          return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
        else
          throw new Error("Set items must all have null values");
      }
      static from(schema, iterable, ctx) {
        const { replacer } = ctx;
        const set2 = new this(schema);
        if (iterable && Symbol.iterator in Object(iterable))
          for (let value of iterable) {
            if (typeof replacer === "function")
              value = replacer.call(iterable, value, value);
            set2.items.push(Pair.createPair(value, null, ctx));
          }
        return set2;
      }
    };
    YAMLSet.tag = "tag:yaml.org,2002:set";
    var set = {
      collection: "map",
      identify: (value) => value instanceof Set,
      nodeClass: YAMLSet,
      default: false,
      tag: "tag:yaml.org,2002:set",
      createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
      resolve(map, onError) {
        if (identity.isMap(map)) {
          if (map.hasAllNullValues(true))
            return Object.assign(new YAMLSet(), map);
          else
            onError("Set items must all have null values");
        } else
          onError("Expected a mapping for this tag");
        return map;
      }
    };
    exports.YAMLSet = YAMLSet;
    exports.set = set;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/timestamp.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    function parseSexagesimal(str2, asBigInt) {
      const sign = str2[0];
      const parts = sign === "-" || sign === "+" ? str2.substring(1) : str2;
      const num = (n) => asBigInt ? BigInt(n) : Number(n);
      const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
      return sign === "-" ? num(-1) * res : res;
    }
    function stringifySexagesimal(node) {
      let { value } = node;
      let num = (n) => n;
      if (typeof value === "bigint")
        num = (n) => BigInt(n);
      else if (isNaN(value) || !isFinite(value))
        return stringifyNumber.stringifyNumber(node);
      let sign = "";
      if (value < 0) {
        sign = "-";
        value *= num(-1);
      }
      const _60 = num(60);
      const parts = [value % _60];
      if (value < 60) {
        parts.unshift(0);
      } else {
        value = (value - parts[0]) / _60;
        parts.unshift(value % _60);
        if (value >= 60) {
          value = (value - parts[0]) / _60;
          parts.unshift(value);
        }
      }
      return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
    }
    var intTime = {
      identify: (value) => typeof value === "bigint" || Number.isInteger(value),
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
      resolve: (str2, _onError, { intAsBigInt }) => parseSexagesimal(str2, intAsBigInt),
      stringify: stringifySexagesimal
    };
    var floatTime = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
      resolve: (str2) => parseSexagesimal(str2, false),
      stringify: stringifySexagesimal
    };
    var timestamp = {
      identify: (value) => value instanceof Date,
      default: true,
      tag: "tag:yaml.org,2002:timestamp",
      // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
      // may be omitted altogether, resulting in a date format. In such a case, the time part is
      // assumed to be 00:00:00Z (start of day, UTC).
      test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
      resolve(str2) {
        const match = str2.match(timestamp.test);
        if (!match)
          throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
        const [, year, month, day, hour, minute, second] = match.map(Number);
        const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
        let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
        const tz = match[8];
        if (tz && tz !== "Z") {
          let d = parseSexagesimal(tz, false);
          if (Math.abs(d) < 30)
            d *= 60;
          date -= 6e4 * d;
        }
        return new Date(date);
      },
      stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
    };
    exports.floatTime = floatTime;
    exports.intTime = intTime;
    exports.timestamp = timestamp;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var binary = require_binary();
    var bool = require_bool2();
    var float = require_float2();
    var int = require_int2();
    var merge = require_merge();
    var omap = require_omap();
    var pairs2 = require_pairs();
    var set = require_set();
    var timestamp = require_timestamp();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.trueTag,
      bool.falseTag,
      int.intBin,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float,
      binary.binary,
      merge.merge,
      omap.omap,
      pairs2.pairs,
      set.set,
      timestamp.intTime,
      timestamp.floatTime,
      timestamp.timestamp
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS({
  "node_modules/yaml/dist/schema/tags.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = require_schema();
    var schema$1 = require_schema2();
    var binary = require_binary();
    var merge = require_merge();
    var omap = require_omap();
    var pairs2 = require_pairs();
    var schema$2 = require_schema3();
    var set = require_set();
    var timestamp = require_timestamp();
    var schemas = /* @__PURE__ */ new Map([
      ["core", schema.schema],
      ["failsafe", [map.map, seq.seq, string.string]],
      ["json", schema$1.schema],
      ["yaml11", schema$2.schema],
      ["yaml-1.1", schema$2.schema]
    ]);
    var tagsByName = {
      binary: binary.binary,
      bool: bool.boolTag,
      float: float.float,
      floatExp: float.floatExp,
      floatNaN: float.floatNaN,
      floatTime: timestamp.floatTime,
      int: int.int,
      intHex: int.intHex,
      intOct: int.intOct,
      intTime: timestamp.intTime,
      map: map.map,
      merge: merge.merge,
      null: _null.nullTag,
      omap: omap.omap,
      pairs: pairs2.pairs,
      seq: seq.seq,
      set: set.set,
      timestamp: timestamp.timestamp
    };
    var coreKnownTags = {
      "tag:yaml.org,2002:binary": binary.binary,
      "tag:yaml.org,2002:merge": merge.merge,
      "tag:yaml.org,2002:omap": omap.omap,
      "tag:yaml.org,2002:pairs": pairs2.pairs,
      "tag:yaml.org,2002:set": set.set,
      "tag:yaml.org,2002:timestamp": timestamp.timestamp
    };
    function getTags(customTags, schemaName, addMergeTag) {
      const schemaTags = schemas.get(schemaName);
      if (schemaTags && !customTags) {
        return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
      }
      let tags = schemaTags;
      if (!tags) {
        if (Array.isArray(customTags))
          tags = [];
        else {
          const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
        }
      }
      if (Array.isArray(customTags)) {
        for (const tag of customTags)
          tags = tags.concat(tag);
      } else if (typeof customTags === "function") {
        tags = customTags(tags.slice());
      }
      if (addMergeTag)
        tags = tags.concat(merge.merge);
      return tags.reduce((tags2, tag) => {
        const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
        if (!tagObj) {
          const tagName = JSON.stringify(tag);
          const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
        }
        if (!tags2.includes(tagObj))
          tags2.push(tagObj);
        return tags2;
      }, []);
    }
    exports.coreKnownTags = coreKnownTags;
    exports.getTags = getTags;
  }
});

// node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS({
  "node_modules/yaml/dist/schema/Schema.js"(exports) {
    "use strict";
    var identity = require_identity();
    var map = require_map();
    var seq = require_seq();
    var string = require_string();
    var tags = require_tags();
    var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    var Schema = class _Schema {
      constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
        this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
        this.name = typeof schema === "string" && schema || "core";
        this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
        this.tags = tags.getTags(customTags, this.name, merge);
        this.toStringOptions = toStringDefaults ?? null;
        Object.defineProperty(this, identity.MAP, { value: map.map });
        Object.defineProperty(this, identity.SCALAR, { value: string.string });
        Object.defineProperty(this, identity.SEQ, { value: seq.seq });
        this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
      }
      clone() {
        const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
        copy.tags = this.tags.slice();
        return copy;
      }
    };
    exports.Schema = Schema;
  }
});

// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyDocument.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyDocument(doc, options) {
      const lines = [];
      let hasDirectives = options.directives === true;
      if (options.directives !== false && doc.directives) {
        const dir = doc.directives.toString(doc);
        if (dir) {
          lines.push(dir);
          hasDirectives = true;
        } else if (doc.directives.docStart)
          hasDirectives = true;
      }
      if (hasDirectives)
        lines.push("---");
      const ctx = stringify.createStringifyContext(doc, options);
      const { commentString } = ctx.options;
      if (doc.commentBefore) {
        if (lines.length !== 1)
          lines.unshift("");
        const cs = commentString(doc.commentBefore);
        lines.unshift(stringifyComment.indentComment(cs, ""));
      }
      let chompKeep = false;
      let contentComment = null;
      if (doc.contents) {
        if (identity.isNode(doc.contents)) {
          if (doc.contents.spaceBefore && hasDirectives)
            lines.push("");
          if (doc.contents.commentBefore) {
            const cs = commentString(doc.contents.commentBefore);
            lines.push(stringifyComment.indentComment(cs, ""));
          }
          ctx.forceBlockIndent = !!doc.comment;
          contentComment = doc.contents.comment;
        }
        const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
        let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
        if (contentComment)
          body += stringifyComment.lineComment(body, "", commentString(contentComment));
        if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
          lines[lines.length - 1] = `--- ${body}`;
        } else
          lines.push(body);
      } else {
        lines.push(stringify.stringify(doc.contents, ctx));
      }
      if (doc.directives?.docEnd) {
        if (doc.comment) {
          const cs = commentString(doc.comment);
          if (cs.includes("\n")) {
            lines.push("...");
            lines.push(stringifyComment.indentComment(cs, ""));
          } else {
            lines.push(`... ${cs}`);
          }
        } else {
          lines.push("...");
        }
      } else {
        let dc = doc.comment;
        if (dc && chompKeep)
          dc = dc.replace(/^\n+/, "");
        if (dc) {
          if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
            lines.push("");
          lines.push(stringifyComment.indentComment(commentString(dc), ""));
        }
      }
      return lines.join("\n") + "\n";
    }
    exports.stringifyDocument = stringifyDocument;
  }
});

// node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS({
  "node_modules/yaml/dist/doc/Document.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var toJS = require_toJS();
    var Schema = require_Schema();
    var stringifyDocument = require_stringifyDocument();
    var anchors = require_anchors();
    var applyReviver = require_applyReviver();
    var createNode = require_createNode();
    var directives = require_directives();
    var Document = class _Document {
      constructor(value, replacer, options) {
        this.commentBefore = null;
        this.comment = null;
        this.errors = [];
        this.warnings = [];
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
        let _replacer = null;
        if (typeof replacer === "function" || Array.isArray(replacer)) {
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const opt = Object.assign({
          intAsBigInt: false,
          keepSourceTokens: false,
          logLevel: "warn",
          prettyErrors: true,
          strict: true,
          stringKeys: false,
          uniqueKeys: true,
          version: "1.2"
        }, options);
        this.options = opt;
        let { version: version2 } = opt;
        if (options?._directives) {
          this.directives = options._directives.atDocument();
          if (this.directives.yaml.explicit)
            version2 = this.directives.yaml.version;
        } else
          this.directives = new directives.Directives({ version: version2 });
        this.setSchema(version2, options);
        this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
      }
      /**
       * Create a deep copy of this Document and its contents.
       *
       * Custom Node values that inherit from `Object` still refer to their original instances.
       */
      clone() {
        const copy = Object.create(_Document.prototype, {
          [identity.NODE_TYPE]: { value: identity.DOC }
        });
        copy.commentBefore = this.commentBefore;
        copy.comment = this.comment;
        copy.errors = this.errors.slice();
        copy.warnings = this.warnings.slice();
        copy.options = Object.assign({}, this.options);
        if (this.directives)
          copy.directives = this.directives.clone();
        copy.schema = this.schema.clone();
        copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** Adds a value to the document. */
      add(value) {
        if (assertCollection(this.contents))
          this.contents.add(value);
      }
      /** Adds a value to the document. */
      addIn(path32, value) {
        if (assertCollection(this.contents))
          this.contents.addIn(path32, value);
      }
      /**
       * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
       *
       * If `node` already has an anchor, `name` is ignored.
       * Otherwise, the `node.anchor` value will be set to `name`,
       * or if an anchor with that name is already present in the document,
       * `name` will be used as a prefix for a new unique anchor.
       * If `name` is undefined, the generated anchor will use 'a' as a prefix.
       */
      createAlias(node, name) {
        if (!node.anchor) {
          const prev = anchors.anchorNames(this);
          node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
        }
        return new Alias.Alias(node.anchor);
      }
      createNode(value, replacer, options) {
        let _replacer = void 0;
        if (typeof replacer === "function") {
          value = replacer.call({ "": value }, "", value);
          _replacer = replacer;
        } else if (Array.isArray(replacer)) {
          const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
          const asStr = replacer.filter(keyToStr).map(String);
          if (asStr.length > 0)
            replacer = replacer.concat(asStr);
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
        const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(
          this,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          anchorPrefix || "a"
        );
        const ctx = {
          aliasDuplicateObjects: aliasDuplicateObjects ?? true,
          keepUndefined: keepUndefined ?? false,
          onAnchor,
          onTagObj,
          replacer: _replacer,
          schema: this.schema,
          sourceObjects
        };
        const node = createNode.createNode(value, tag, ctx);
        if (flow && identity.isCollection(node))
          node.flow = true;
        setAnchors();
        return node;
      }
      /**
       * Convert a key and a value into a `Pair` using the current schema,
       * recursively wrapping all values as `Scalar` or `Collection` nodes.
       */
      createPair(key, value, options = {}) {
        const k = this.createNode(key, null, options);
        const v = this.createNode(value, null, options);
        return new Pair.Pair(k, v);
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        return assertCollection(this.contents) ? this.contents.delete(key) : false;
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path32) {
        if (Collection.isEmptyPath(path32)) {
          if (this.contents == null)
            return false;
          this.contents = null;
          return true;
        }
        return assertCollection(this.contents) ? this.contents.deleteIn(path32) : false;
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      get(key, keepScalar) {
        return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
      }
      /**
       * Returns item at `path`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path32, keepScalar) {
        if (Collection.isEmptyPath(path32))
          return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
        return identity.isCollection(this.contents) ? this.contents.getIn(path32, keepScalar) : void 0;
      }
      /**
       * Checks if the document includes a value with the key `key`.
       */
      has(key) {
        return identity.isCollection(this.contents) ? this.contents.has(key) : false;
      }
      /**
       * Checks if the document includes a value at `path`.
       */
      hasIn(path32) {
        if (Collection.isEmptyPath(path32))
          return this.contents !== void 0;
        return identity.isCollection(this.contents) ? this.contents.hasIn(path32) : false;
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      set(key, value) {
        if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, [key], value);
        } else if (assertCollection(this.contents)) {
          this.contents.set(key, value);
        }
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path32, value) {
        if (Collection.isEmptyPath(path32)) {
          this.contents = value;
        } else if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, Array.from(path32), value);
        } else if (assertCollection(this.contents)) {
          this.contents.setIn(path32, value);
        }
      }
      /**
       * Change the YAML version and schema used by the document.
       * A `null` version disables support for directives, explicit tags, anchors, and aliases.
       * It also requires the `schema` option to be given as a `Schema` instance value.
       *
       * Overrides all previously set schema options.
       */
      setSchema(version2, options = {}) {
        if (typeof version2 === "number")
          version2 = String(version2);
        let opt;
        switch (version2) {
          case "1.1":
            if (this.directives)
              this.directives.yaml.version = "1.1";
            else
              this.directives = new directives.Directives({ version: "1.1" });
            opt = { resolveKnownTags: false, schema: "yaml-1.1" };
            break;
          case "1.2":
          case "next":
            if (this.directives)
              this.directives.yaml.version = version2;
            else
              this.directives = new directives.Directives({ version: version2 });
            opt = { resolveKnownTags: true, schema: "core" };
            break;
          case null:
            if (this.directives)
              delete this.directives;
            opt = null;
            break;
          default: {
            const sv = JSON.stringify(version2);
            throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
          }
        }
        if (options.schema instanceof Object)
          this.schema = options.schema;
        else if (opt)
          this.schema = new Schema.Schema(Object.assign(opt, options));
        else
          throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
      }
      // json & jsonArg are only used from toJSON()
      toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc: this,
          keep: !json,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
      /**
       * A JSON representation of the document `contents`.
       *
       * @param jsonArg Used by `JSON.stringify` to indicate the array index or
       *   property name.
       */
      toJSON(jsonArg, onAnchor) {
        return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
      }
      /** A YAML representation of the document. */
      toString(options = {}) {
        if (this.errors.length > 0)
          throw new Error("Document with errors cannot be stringified");
        if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
          const s = JSON.stringify(options.indent);
          throw new Error(`"indent" option must be a positive integer, not ${s}`);
        }
        return stringifyDocument.stringifyDocument(this, options);
      }
    };
    function assertCollection(contents) {
      if (identity.isCollection(contents))
        return true;
      throw new Error("Expected a YAML collection as document contents");
    }
    exports.Document = Document;
  }
});

// node_modules/yaml/dist/errors.js
var require_errors = __commonJS({
  "node_modules/yaml/dist/errors.js"(exports) {
    "use strict";
    var YAMLError = class extends Error {
      constructor(name, pos, code2, message) {
        super();
        this.name = name;
        this.code = code2;
        this.message = message;
        this.pos = pos;
      }
    };
    var YAMLParseError = class extends YAMLError {
      constructor(pos, code2, message) {
        super("YAMLParseError", pos, code2, message);
      }
    };
    var YAMLWarning = class extends YAMLError {
      constructor(pos, code2, message) {
        super("YAMLWarning", pos, code2, message);
      }
    };
    var prettifyError = (src, lc) => (error) => {
      if (error.pos[0] === -1)
        return;
      error.linePos = error.pos.map((pos) => lc.linePos(pos));
      const { line, col } = error.linePos[0];
      error.message += ` at line ${line}, column ${col}`;
      let ci = col - 1;
      let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
      if (ci >= 60 && lineStr.length > 80) {
        const trimStart = Math.min(ci - 39, lineStr.length - 79);
        lineStr = "\u2026" + lineStr.substring(trimStart);
        ci -= trimStart - 1;
      }
      if (lineStr.length > 80)
        lineStr = lineStr.substring(0, 79) + "\u2026";
      if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
        let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
        if (prev.length > 80)
          prev = prev.substring(0, 79) + "\u2026\n";
        lineStr = prev + lineStr;
      }
      if (/[^ ]/.test(lineStr)) {
        let count = 1;
        const end = error.linePos[1];
        if (end?.line === line && end.col > col) {
          count = Math.max(1, Math.min(end.col - col, 80 - ci));
        }
        const pointer = " ".repeat(ci) + "^".repeat(count);
        error.message += `:

${lineStr}
${pointer}
`;
      }
    };
    exports.YAMLError = YAMLError;
    exports.YAMLParseError = YAMLParseError;
    exports.YAMLWarning = YAMLWarning;
    exports.prettifyError = prettifyError;
  }
});

// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS({
  "node_modules/yaml/dist/compose/resolve-props.js"(exports) {
    "use strict";
    function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
      let spaceBefore = false;
      let atNewline = startOnNewline;
      let hasSpace = startOnNewline;
      let comment = "";
      let commentSep = "";
      let hasNewline = false;
      let reqSpace = false;
      let tab = null;
      let anchor = null;
      let tag = null;
      let newlineAfterProp = null;
      let comma = null;
      let found = null;
      let start = null;
      for (const token of tokens) {
        if (reqSpace) {
          if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
            onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
          reqSpace = false;
        }
        if (tab) {
          if (atNewline && token.type !== "comment" && token.type !== "newline") {
            onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
          }
          tab = null;
        }
        switch (token.type) {
          case "space":
            if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
              tab = token;
            }
            hasSpace = true;
            break;
          case "comment": {
            if (!hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = token.source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += commentSep + cb;
            commentSep = "";
            atNewline = false;
            break;
          }
          case "newline":
            if (atNewline) {
              if (comment)
                comment += token.source;
              else if (!found || indicator !== "seq-item-ind")
                spaceBefore = true;
            } else
              commentSep += token.source;
            atNewline = true;
            hasNewline = true;
            if (anchor || tag)
              newlineAfterProp = token;
            hasSpace = true;
            break;
          case "anchor":
            if (anchor)
              onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
            if (token.source.endsWith(":"))
              onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
            anchor = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          case "tag": {
            if (tag)
              onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
            tag = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          }
          case indicator:
            if (anchor || tag)
              onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
            if (found)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
            found = token;
            atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
            hasSpace = false;
            break;
          case "comma":
            if (flow) {
              if (comma)
                onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
              comma = token;
              atNewline = false;
              hasSpace = false;
              break;
            }
          // else fallthrough
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
            atNewline = false;
            hasSpace = false;
        }
      }
      const last = tokens[tokens.length - 1];
      const end = last ? last.offset + last.source.length : offset;
      if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
        onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      }
      if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      return {
        comma,
        found,
        spaceBefore,
        comment,
        hasNewline,
        anchor,
        tag,
        newlineAfterProp,
        end,
        start: start ?? end
      };
    }
    exports.resolveProps = resolveProps;
  }
});

// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS({
  "node_modules/yaml/dist/compose/util-contains-newline.js"(exports) {
    "use strict";
    function containsNewline(key) {
      if (!key)
        return null;
      switch (key.type) {
        case "alias":
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          if (key.source.includes("\n"))
            return true;
          if (key.end) {
            for (const st of key.end)
              if (st.type === "newline")
                return true;
          }
          return false;
        case "flow-collection":
          for (const it of key.items) {
            for (const st of it.start)
              if (st.type === "newline")
                return true;
            if (it.sep) {
              for (const st of it.sep)
                if (st.type === "newline")
                  return true;
            }
            if (containsNewline(it.key) || containsNewline(it.value))
              return true;
          }
          return false;
        default:
          return true;
      }
    }
    exports.containsNewline = containsNewline;
  }
});

// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS({
  "node_modules/yaml/dist/compose/util-flow-indent-check.js"(exports) {
    "use strict";
    var utilContainsNewline = require_util_contains_newline();
    function flowIndentCheck(indent, fc, onError) {
      if (fc?.type === "flow-collection") {
        const end = fc.end[0];
        if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
          const msg = "Flow end indicator should be more indented than parent";
          onError(end, "BAD_INDENT", msg, true);
        }
      }
    }
    exports.flowIndentCheck = flowIndentCheck;
  }
});

// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS({
  "node_modules/yaml/dist/compose/util-map-includes.js"(exports) {
    "use strict";
    var identity = require_identity();
    function mapIncludes(ctx, items, search2) {
      const { uniqueKeys } = ctx.options;
      if (uniqueKeys === false)
        return false;
      const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
      return items.some((pair) => isEqual(pair.key, search2));
    }
    exports.mapIncludes = mapIncludes;
  }
});

// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-map.js"(exports) {
    "use strict";
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    var utilMapIncludes = require_util_map_includes();
    var startColMsg = "All mapping items must start at the same column";
    function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
      const map = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      let offset = bm.offset;
      let commentEnd = null;
      for (const collItem of bm.items) {
        const { start, key, sep, value } = collItem;
        const keyProps = resolveProps.resolveProps(start, {
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: bm.indent,
          startOnNewline: true
        });
        const implicitKey = !keyProps.found;
        if (implicitKey) {
          if (key) {
            if (key.type === "block-seq")
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
            else if ("indent" in key && key.indent !== bm.indent)
              onError(offset, "BAD_INDENT", startColMsg);
          }
          if (!keyProps.anchor && !keyProps.tag && !sep) {
            commentEnd = keyProps.end;
            if (keyProps.comment) {
              if (map.comment)
                map.comment += "\n" + keyProps.comment;
              else
                map.comment = keyProps.comment;
            }
            continue;
          }
          if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
            onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
          }
        } else if (keyProps.found?.indent !== bm.indent) {
          onError(offset, "BAD_INDENT", startColMsg);
        }
        ctx.atKey = true;
        const keyStart = keyProps.end;
        const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
        ctx.atKey = false;
        if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: bm.indent,
          startOnNewline: !key || key.type === "block-scalar"
        });
        offset = valueProps.end;
        if (valueProps.found) {
          if (implicitKey) {
            if (value?.type === "block-map" && !valueProps.hasNewline)
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
            if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
              onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
          if (ctx.schema.compat)
            utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
          offset = valueNode.range[2];
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        } else {
          if (implicitKey)
            onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
          if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        }
      }
      if (commentEnd && commentEnd < offset)
        onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
      map.range = [bm.offset, offset, commentEnd ?? offset];
      return map;
    }
    exports.resolveBlockMap = resolveBlockMap;
  }
});

// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-seq.js"(exports) {
    "use strict";
    var YAMLSeq = require_YAMLSeq();
    var resolveProps = require_resolve_props();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
      const seq = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = bs.offset;
      let commentEnd = null;
      for (const { start, value } of bs.items) {
        const props = resolveProps.resolveProps(start, {
          indicator: "seq-item-ind",
          next: value,
          offset,
          onError,
          parentIndent: bs.indent,
          startOnNewline: true
        });
        if (!props.found) {
          if (props.anchor || props.tag || value) {
            if (value?.type === "block-seq")
              onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
            else
              onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
          } else {
            commentEnd = props.end;
            if (props.comment)
              seq.comment = props.comment;
            continue;
          }
        }
        const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
        offset = node.range[2];
        seq.items.push(node);
      }
      seq.range = [bs.offset, offset, commentEnd ?? offset];
      return seq;
    }
    exports.resolveBlockSeq = resolveBlockSeq;
  }
});

// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS({
  "node_modules/yaml/dist/compose/resolve-end.js"(exports) {
    "use strict";
    function resolveEnd(end, offset, reqSpace, onError) {
      let comment = "";
      if (end) {
        let hasSpace = false;
        let sep = "";
        for (const token of end) {
          const { source, type } = token;
          switch (type) {
            case "space":
              hasSpace = true;
              break;
            case "comment": {
              if (reqSpace && !hasSpace)
                onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
              const cb = source.substring(1) || " ";
              if (!comment)
                comment = cb;
              else
                comment += sep + cb;
              sep = "";
              break;
            }
            case "newline":
              if (comment)
                sep += source;
              hasSpace = true;
              break;
            default:
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
          }
          offset += source.length;
        }
      }
      return { comment, offset };
    }
    exports.resolveEnd = resolveEnd;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilMapIncludes = require_util_map_includes();
    var blockMsg = "Block collections are not allowed within flow collections";
    var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
    function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
      const isMap = fc.start.source === "{";
      const fcName = isMap ? "flow map" : "flow sequence";
      const NodeClass = tag?.nodeClass ?? (isMap ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
      const coll = new NodeClass(ctx.schema);
      coll.flow = true;
      const atRoot = ctx.atRoot;
      if (atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = fc.offset + fc.start.source.length;
      for (let i = 0; i < fc.items.length; ++i) {
        const collItem = fc.items[i];
        const { start, key, sep, value } = collItem;
        const props = resolveProps.resolveProps(start, {
          flow: fcName,
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (!props.found) {
          if (!props.anchor && !props.tag && !sep && !value) {
            if (i === 0 && props.comma)
              onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
            else if (i < fc.items.length - 1)
              onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
            if (props.comment) {
              if (coll.comment)
                coll.comment += "\n" + props.comment;
              else
                coll.comment = props.comment;
            }
            offset = props.end;
            continue;
          }
          if (!isMap && ctx.options.strict && utilContainsNewline.containsNewline(key))
            onError(
              key,
              // checked by containsNewline()
              "MULTILINE_IMPLICIT_KEY",
              "Implicit keys of flow sequence pairs need to be on a single line"
            );
        }
        if (i === 0) {
          if (props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        } else {
          if (!props.comma)
            onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
          if (props.comment) {
            let prevItemComment = "";
            loop: for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
            if (prevItemComment) {
              let prev = coll.items[coll.items.length - 1];
              if (identity.isPair(prev))
                prev = prev.value ?? prev.key;
              if (prev.comment)
                prev.comment += "\n" + prevItemComment;
              else
                prev.comment = prevItemComment;
              props.comment = props.comment.substring(prevItemComment.length + 1);
            }
          }
        }
        if (!isMap && !sep && !props.found) {
          const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
          coll.items.push(valueNode);
          offset = valueNode.range[2];
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else {
          ctx.atKey = true;
          const keyStart = props.end;
          const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
          if (isBlock(key))
            onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
          ctx.atKey = false;
          const valueProps = resolveProps.resolveProps(sep ?? [], {
            flow: fcName,
            indicator: "map-value-ind",
            next: value,
            offset: keyNode.range[2],
            onError,
            parentIndent: fc.indent,
            startOnNewline: false
          });
          if (valueProps.found) {
            if (!isMap && !props.found && ctx.options.strict) {
              if (sep)
                for (const st of sep) {
                  if (st === valueProps.found)
                    break;
                  if (st.type === "newline") {
                    onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                    break;
                  }
                }
              if (props.start < valueProps.found.offset - 1024)
                onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
            }
          } else if (value) {
            if ("source" in value && value.source?.[0] === ":")
              onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
            else
              onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
          if (valueNode) {
            if (isBlock(value))
              onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
          } else if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          if (isMap) {
            const map = coll;
            if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
              onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
            map.items.push(pair);
          } else {
            const map = new YAMLMap.YAMLMap(ctx.schema);
            map.flow = true;
            map.items.push(pair);
            const endRange = (valueNode ?? keyNode).range;
            map.range = [keyNode.range[0], endRange[1], endRange[2]];
            coll.items.push(map);
          }
          offset = valueNode ? valueNode.range[2] : valueProps.end;
        }
      }
      const expectedEnd = isMap ? "}" : "]";
      const [ce, ...ee] = fc.end;
      let cePos = offset;
      if (ce?.source === expectedEnd)
        cePos = ce.offset + ce.source.length;
      else {
        const name = fcName[0].toUpperCase() + fcName.substring(1);
        const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
        onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
        if (ce && ce.source.length !== 1)
          ee.unshift(ce);
      }
      if (ee.length > 0) {
        const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
        if (end.comment) {
          if (coll.comment)
            coll.comment += "\n" + end.comment;
          else
            coll.comment = end.comment;
        }
        coll.range = [fc.offset, cePos, end.offset];
      } else {
        coll.range = [fc.offset, cePos, cePos];
      }
      return coll;
    }
    exports.resolveFlowCollection = resolveFlowCollection;
  }
});

// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS({
  "node_modules/yaml/dist/compose/compose-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveBlockMap = require_resolve_block_map();
    var resolveBlockSeq = require_resolve_block_seq();
    var resolveFlowCollection = require_resolve_flow_collection();
    function resolveCollection(CN, ctx, token, onError, tagName, tag) {
      const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
      const Coll = coll.constructor;
      if (tagName === "!" || tagName === Coll.tagName) {
        coll.tag = Coll.tagName;
        return coll;
      }
      if (tagName)
        coll.tag = tagName;
      return coll;
    }
    function composeCollection(CN, ctx, token, props, onError) {
      const tagToken = props.tag;
      const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
      if (token.type === "block-seq") {
        const { anchor, newlineAfterProp: nl } = props;
        const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
        if (lastProp && (!nl || nl.offset < lastProp.offset)) {
          const message = "Missing newline after block sequence props";
          onError(lastProp, "MISSING_CHAR", message);
        }
      }
      const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
      if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
      let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
      if (!tag) {
        const kt = ctx.schema.knownTags[tagName];
        if (kt?.collection === expType) {
          ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
          tag = kt;
        } else {
          if (kt) {
            onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
          } else {
            onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
          }
          return resolveCollection(CN, ctx, token, onError, tagName);
        }
      }
      const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
      const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
      const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
      node.range = coll.range;
      node.tag = tagName;
      if (tag?.format)
        node.format = tag.format;
      return node;
    }
    exports.composeCollection = composeCollection;
  }
});

// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function resolveBlockScalar(ctx, scalar, onError) {
      const start = scalar.offset;
      const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
      if (!header)
        return { value: "", type: null, comment: "", range: [start, start, start] };
      const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
      const lines = scalar.source ? splitLines(scalar.source) : [];
      let chompStart = lines.length;
      for (let i = lines.length - 1; i >= 0; --i) {
        const content = lines[i][1];
        if (content === "" || content === "\r")
          chompStart = i;
        else
          break;
      }
      if (chompStart === 0) {
        const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
        let end2 = start + header.length;
        if (scalar.source)
          end2 += scalar.source.length;
        return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
      }
      let trimIndent = scalar.indent + header.indent;
      let offset = scalar.offset + header.length;
      let contentStart = 0;
      for (let i = 0; i < chompStart; ++i) {
        const [indent, content] = lines[i];
        if (content === "" || content === "\r") {
          if (header.indent === 0 && indent.length > trimIndent)
            trimIndent = indent.length;
        } else {
          if (indent.length < trimIndent) {
            const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
            onError(offset + indent.length, "MISSING_CHAR", message);
          }
          if (header.indent === 0)
            trimIndent = indent.length;
          contentStart = i;
          if (trimIndent === 0 && !ctx.atRoot) {
            const message = "Block scalar values in collections must be indented";
            onError(offset, "BAD_INDENT", message);
          }
          break;
        }
        offset += indent.length + content.length + 1;
      }
      for (let i = lines.length - 1; i >= chompStart; --i) {
        if (lines[i][0].length > trimIndent)
          chompStart = i + 1;
      }
      let value = "";
      let sep = "";
      let prevMoreIndented = false;
      for (let i = 0; i < contentStart; ++i)
        value += lines[i][0].slice(trimIndent) + "\n";
      for (let i = contentStart; i < chompStart; ++i) {
        let [indent, content] = lines[i];
        offset += indent.length + content.length + 1;
        const crlf = content[content.length - 1] === "\r";
        if (crlf)
          content = content.slice(0, -1);
        if (content && indent.length < trimIndent) {
          const src = header.indent ? "explicit indentation indicator" : "first line";
          const message = `Block scalar lines must not be less indented than their ${src}`;
          onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
          indent = "";
        }
        if (type === Scalar.Scalar.BLOCK_LITERAL) {
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
        } else if (indent.length > trimIndent || content[0] === "	") {
          if (sep === " ")
            sep = "\n";
          else if (!prevMoreIndented && sep === "\n")
            sep = "\n\n";
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
          prevMoreIndented = true;
        } else if (content === "") {
          if (sep === "\n")
            value += "\n";
          else
            sep = "\n";
        } else {
          value += sep + content;
          sep = " ";
          prevMoreIndented = false;
        }
      }
      switch (header.chomp) {
        case "-":
          break;
        case "+":
          for (let i = chompStart; i < lines.length; ++i)
            value += "\n" + lines[i][0].slice(trimIndent);
          if (value[value.length - 1] !== "\n")
            value += "\n";
          break;
        default:
          value += "\n";
      }
      const end = start + header.length + scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    function parseBlockScalarHeader({ offset, props }, strict, onError) {
      if (props[0].type !== "block-scalar-header") {
        onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
        return null;
      }
      const { source } = props[0];
      const mode = source[0];
      let indent = 0;
      let chomp = "";
      let error = -1;
      for (let i = 1; i < source.length; ++i) {
        const ch = source[i];
        if (!chomp && (ch === "-" || ch === "+"))
          chomp = ch;
        else {
          const n = Number(ch);
          if (!indent && n)
            indent = n;
          else if (error === -1)
            error = offset + i;
        }
      }
      if (error !== -1)
        onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
      let hasSpace = false;
      let comment = "";
      let length = source.length;
      for (let i = 1; i < props.length; ++i) {
        const token = props[i];
        switch (token.type) {
          case "space":
            hasSpace = true;
          // fallthrough
          case "newline":
            length += token.source.length;
            break;
          case "comment":
            if (strict && !hasSpace) {
              const message = "Comments must be separated from other tokens by white space characters";
              onError(token, "MISSING_CHAR", message);
            }
            length += token.source.length;
            comment = token.source.substring(1);
            break;
          case "error":
            onError(token, "UNEXPECTED_TOKEN", token.message);
            length += token.source.length;
            break;
          /* istanbul ignore next should not happen */
          default: {
            const message = `Unexpected token in block scalar header: ${token.type}`;
            onError(token, "UNEXPECTED_TOKEN", message);
            const ts = token.source;
            if (ts && typeof ts === "string")
              length += ts.length;
          }
        }
      }
      return { mode, indent, chomp, comment, length };
    }
    function splitLines(source) {
      const split2 = source.split(/\n( *)/);
      const first = split2[0];
      const m = first.match(/^( *)/);
      const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
      const lines = [line0];
      for (let i = 1; i < split2.length; i += 2)
        lines.push([split2[i], split2[i + 1]]);
      return lines;
    }
    exports.resolveBlockScalar = resolveBlockScalar;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var resolveEnd = require_resolve_end();
    function resolveFlowScalar(scalar, strict, onError) {
      const { offset, type, source, end } = scalar;
      let _type;
      let value;
      const _onError = (rel, code2, msg) => onError(offset + rel, code2, msg);
      switch (type) {
        case "scalar":
          _type = Scalar.Scalar.PLAIN;
          value = plainValue(source, _onError);
          break;
        case "single-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_SINGLE;
          value = singleQuotedValue(source, _onError);
          break;
        case "double-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_DOUBLE;
          value = doubleQuotedValue(source, _onError);
          break;
        /* istanbul ignore next should not happen */
        default:
          onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
          return {
            value: "",
            type: null,
            comment: "",
            range: [offset, offset + source.length, offset + source.length]
          };
      }
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
      return {
        value,
        type: _type,
        comment: re.comment,
        range: [offset, valueEnd, re.offset]
      };
    }
    function plainValue(source, onError) {
      let badChar = "";
      switch (source[0]) {
        /* istanbul ignore next should not happen */
        case "	":
          badChar = "a tab character";
          break;
        case ",":
          badChar = "flow indicator character ,";
          break;
        case "%":
          badChar = "directive indicator character %";
          break;
        case "|":
        case ">": {
          badChar = `block scalar indicator ${source[0]}`;
          break;
        }
        case "@":
        case "`": {
          badChar = `reserved character ${source[0]}`;
          break;
        }
      }
      if (badChar)
        onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
      return unfoldLines(source);
    }
    function singleQuotedValue(source, onError) {
      if (source[source.length - 1] !== "'" || source.length === 1)
        onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
      return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
    }
    function unfoldLines(source) {
      const line = /(.*?)\r?\n/sy;
      let match = line.exec(source);
      if (!match)
        return source;
      let trimEnd, trimBoth;
      try {
        trimEnd = new RegExp("(?<![ 	])[ 	]+$");
        trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
      } catch {
        trimEnd = /[ \t]+$/;
        trimBoth = /^[ \t]+|[ \t]+$/g;
      }
      let res = match[1].replace(trimEnd, "");
      let sep = " ";
      let pos = line.lastIndex;
      while (match = line.exec(source)) {
        const lm = match[1].replace(trimBoth, "");
        if (lm === "") {
          if (sep === "\n")
            res += sep;
          else
            sep = "\n";
        } else {
          res += sep + lm;
          sep = " ";
        }
        pos = line.lastIndex;
      }
      const last = /[ \t]*(.*)/sy;
      last.lastIndex = pos;
      match = last.exec(source);
      return res + sep + (match?.[1] ?? "");
    }
    function doubleQuotedValue(source, onError) {
      let res = "";
      for (let i = 1; i < source.length - 1; ++i) {
        const ch = source[i];
        if (ch === "\r" && source[i + 1] === "\n")
          continue;
        if (ch === "\n") {
          const { fold, offset } = foldNewline(source, i);
          res += fold;
          i = offset;
        } else if (ch === "\\") {
          let next = source[++i];
          const cc = escapeCodes[next];
          if (cc)
            res += cc;
          else if (next === "\n") {
            next = source[i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "\r" && source[i + 1] === "\n") {
            next = source[++i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "x" || next === "u" || next === "U") {
            const length = next === "x" ? 2 : next === "u" ? 4 : 8;
            res += parseCharCode(source, i + 1, length, onError);
            i += length;
          } else {
            const raw = source.substr(i - 1, 2);
            onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
            res += raw;
          }
        } else if (ch === " " || ch === "	") {
          const wsStart = i;
          let next = source[i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
          if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
            res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
        } else {
          res += ch;
        }
      }
      if (source[source.length - 1] !== '"' || source.length === 1)
        onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
      return res;
    }
    function foldNewline(source, offset) {
      let fold = "";
      let ch = source[offset + 1];
      while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
        if (ch === "\r" && source[offset + 2] !== "\n")
          break;
        if (ch === "\n")
          fold += "\n";
        offset += 1;
        ch = source[offset + 1];
      }
      if (!fold)
        fold = " ";
      return { fold, offset };
    }
    var escapeCodes = {
      "0": "\0",
      // null character
      a: "\x07",
      // bell character
      b: "\b",
      // backspace
      e: "\x1B",
      // escape character
      f: "\f",
      // form feed
      n: "\n",
      // line feed
      r: "\r",
      // carriage return
      t: "	",
      // horizontal tab
      v: "\v",
      // vertical tab
      N: "\x85",
      // Unicode next line
      _: "\xA0",
      // Unicode non-breaking space
      L: "\u2028",
      // Unicode line separator
      P: "\u2029",
      // Unicode paragraph separator
      " ": " ",
      '"': '"',
      "/": "/",
      "\\": "\\",
      "	": "	"
    };
    function parseCharCode(source, offset, length, onError) {
      const cc = source.substr(offset, length);
      const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
      const code2 = ok ? parseInt(cc, 16) : NaN;
      try {
        return String.fromCodePoint(code2);
      } catch {
        const raw = source.substr(offset - 2, length + 2);
        onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        return raw;
      }
    }
    exports.resolveFlowScalar = resolveFlowScalar;
  }
});

// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS({
  "node_modules/yaml/dist/compose/compose-scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    function composeScalar(ctx, token, tagToken, onError) {
      const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
      const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
      let tag;
      if (ctx.options.stringKeys && ctx.atKey) {
        tag = ctx.schema[identity.SCALAR];
      } else if (tagName)
        tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
      else if (token.type === "scalar")
        tag = findScalarTagByTest(ctx, value, token, onError);
      else
        tag = ctx.schema[identity.SCALAR];
      let scalar;
      try {
        const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
        scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
        scalar = new Scalar.Scalar(value);
      }
      scalar.range = range;
      scalar.source = value;
      if (type)
        scalar.type = type;
      if (tagName)
        scalar.tag = tagName;
      if (tag.format)
        scalar.format = tag.format;
      if (comment)
        scalar.comment = comment;
      return scalar;
    }
    function findScalarTagByName(schema, value, tagName, tagToken, onError) {
      if (tagName === "!")
        return schema[identity.SCALAR];
      const matchWithTest = [];
      for (const tag of schema.tags) {
        if (!tag.collection && tag.tag === tagName) {
          if (tag.default && tag.test)
            matchWithTest.push(tag);
          else
            return tag;
        }
      }
      for (const tag of matchWithTest)
        if (tag.test?.test(value))
          return tag;
      const kt = schema.knownTags[tagName];
      if (kt && !kt.collection) {
        schema.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
        return kt;
      }
      onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
      return schema[identity.SCALAR];
    }
    function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
      const tag = schema.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema[identity.SCALAR];
      if (schema.compat) {
        const compat = schema.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema[identity.SCALAR];
        if (tag.tag !== compat.tag) {
          const ts = directives.tagString(tag.tag);
          const cs = directives.tagString(compat.tag);
          const msg = `Value may be parsed as either ${ts} or ${cs}`;
          onError(token, "TAG_RESOLVE_FAILED", msg, true);
        }
      }
      return tag;
    }
    exports.composeScalar = composeScalar;
  }
});

// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS({
  "node_modules/yaml/dist/compose/util-empty-scalar-position.js"(exports) {
    "use strict";
    function emptyScalarPosition(offset, before, pos) {
      if (before) {
        pos ?? (pos = before.length);
        for (let i = pos - 1; i >= 0; --i) {
          let st = before[i];
          switch (st.type) {
            case "space":
            case "comment":
            case "newline":
              offset -= st.source.length;
              continue;
          }
          st = before[++i];
          while (st?.type === "space") {
            offset += st.source.length;
            st = before[++i];
          }
          break;
        }
      }
      return offset;
    }
    exports.emptyScalarPosition = emptyScalarPosition;
  }
});

// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS({
  "node_modules/yaml/dist/compose/compose-node.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var composeCollection = require_compose_collection();
    var composeScalar = require_compose_scalar();
    var resolveEnd = require_resolve_end();
    var utilEmptyScalarPosition = require_util_empty_scalar_position();
    var CN = { composeNode, composeEmptyNode };
    function composeNode(ctx, token, props, onError) {
      const atKey = ctx.atKey;
      const { spaceBefore, comment, anchor, tag } = props;
      let node;
      let isSrcToken = true;
      switch (token.type) {
        case "alias":
          node = composeAlias(ctx, token, onError);
          if (anchor || tag)
            onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
          break;
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "block-scalar":
          node = composeScalar.composeScalar(ctx, token, tag, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
          break;
        case "block-map":
        case "block-seq":
        case "flow-collection":
          try {
            node = composeCollection.composeCollection(CN, ctx, token, props, onError);
            if (anchor)
              node.anchor = anchor.source.substring(1);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            onError(token, "RESOURCE_EXHAUSTION", message);
          }
          break;
        default: {
          const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
          onError(token, "UNEXPECTED_TOKEN", message);
          isSrcToken = false;
        }
      }
      node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
      if (anchor && node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
        const msg = "With stringKeys, all keys must be strings";
        onError(tag ?? token, "NON_STRING_KEY", msg);
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        if (token.type === "scalar" && token.source === "")
          node.comment = comment;
        else
          node.commentBefore = comment;
      }
      if (ctx.options.keepSourceTokens && isSrcToken)
        node.srcToken = token;
      return node;
    }
    function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
      const token = {
        type: "scalar",
        offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
        indent: -1,
        source: ""
      };
      const node = composeScalar.composeScalar(ctx, token, tag, onError);
      if (anchor) {
        node.anchor = anchor.source.substring(1);
        if (node.anchor === "")
          onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        node.comment = comment;
        node.range[2] = end;
      }
      return node;
    }
    function composeAlias({ options }, { offset, source, end }, onError) {
      const alias = new Alias.Alias(source.substring(1));
      if (alias.source === "")
        onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
      if (alias.source.endsWith(":"))
        onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
      alias.range = [offset, valueEnd, re.offset];
      if (re.comment)
        alias.comment = re.comment;
      return alias;
    }
    exports.composeEmptyNode = composeEmptyNode;
    exports.composeNode = composeNode;
  }
});

// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS({
  "node_modules/yaml/dist/compose/compose-doc.js"(exports) {
    "use strict";
    var Document = require_Document();
    var composeNode = require_compose_node();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    function composeDoc(options, directives, { offset, start, value, end }, onError) {
      const opts = Object.assign({ _directives: directives }, options);
      const doc = new Document.Document(void 0, opts);
      const ctx = {
        atKey: false,
        atRoot: true,
        directives: doc.directives,
        options: doc.options,
        schema: doc.schema
      };
      const props = resolveProps.resolveProps(start, {
        indicator: "doc-start",
        next: value ?? end?.[0],
        offset,
        onError,
        parentIndent: 0,
        startOnNewline: true
      });
      if (props.found) {
        doc.directives.docStart = true;
        if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
          onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
      }
      doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
      const contentEnd = doc.contents.range[2];
      const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
      if (re.comment)
        doc.comment = re.comment;
      doc.range = [offset, contentEnd, re.offset];
      return doc;
    }
    exports.composeDoc = composeDoc;
  }
});

// node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS({
  "node_modules/yaml/dist/compose/composer.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var directives = require_directives();
    var Document = require_Document();
    var errors = require_errors();
    var identity = require_identity();
    var composeDoc = require_compose_doc();
    var resolveEnd = require_resolve_end();
    function getErrorPos(src) {
      if (typeof src === "number")
        return [src, src + 1];
      if (Array.isArray(src))
        return src.length === 2 ? src : [src[0], src[1]];
      const { offset, source } = src;
      return [offset, offset + (typeof source === "string" ? source.length : 1)];
    }
    function parsePrelude(prelude) {
      let comment = "";
      let atComment = false;
      let afterEmptyLine = false;
      for (let i = 0; i < prelude.length; ++i) {
        const source = prelude[i];
        switch (source[0]) {
          case "#":
            comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
            atComment = true;
            afterEmptyLine = false;
            break;
          case "%":
            if (prelude[i + 1]?.[0] !== "#")
              i += 1;
            atComment = false;
            break;
          default:
            if (!atComment)
              afterEmptyLine = true;
            atComment = false;
        }
      }
      return { comment, afterEmptyLine };
    }
    var Composer = class {
      constructor(options = {}) {
        this.doc = null;
        this.atDirectives = false;
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
        this.onError = (source, code2, message, warning) => {
          const pos = getErrorPos(source);
          if (warning)
            this.warnings.push(new errors.YAMLWarning(pos, code2, message));
          else
            this.errors.push(new errors.YAMLParseError(pos, code2, message));
        };
        this.directives = new directives.Directives({ version: options.version || "1.2" });
        this.options = options;
      }
      decorate(doc, afterDoc) {
        const { comment, afterEmptyLine } = parsePrelude(this.prelude);
        if (comment) {
          const dc = doc.contents;
          if (afterDoc) {
            doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
          } else if (afterEmptyLine || doc.directives.docStart || !dc) {
            doc.commentBefore = comment;
          } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
            let it = dc.items[0];
            if (identity.isPair(it))
              it = it.key;
            const cb = it.commentBefore;
            it.commentBefore = cb ? `${comment}
${cb}` : comment;
          } else {
            const cb = dc.commentBefore;
            dc.commentBefore = cb ? `${comment}
${cb}` : comment;
          }
        }
        if (afterDoc) {
          for (let i = 0; i < this.errors.length; ++i)
            doc.errors.push(this.errors[i]);
          for (let i = 0; i < this.warnings.length; ++i)
            doc.warnings.push(this.warnings[i]);
        } else {
          doc.errors = this.errors;
          doc.warnings = this.warnings;
        }
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
      }
      /**
       * Current stream status information.
       *
       * Mostly useful at the end of input for an empty stream.
       */
      streamInfo() {
        return {
          comment: parsePrelude(this.prelude).comment,
          directives: this.directives,
          errors: this.errors,
          warnings: this.warnings
        };
      }
      /**
       * Compose tokens into documents.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *compose(tokens, forceDoc = false, endOffset = -1) {
        for (const token of tokens)
          yield* this.next(token);
        yield* this.end(forceDoc, endOffset);
      }
      /** Advance the composer by one CST token. */
      *next(token) {
        if (node_process.env.LOG_STREAM)
          console.dir(token, { depth: null });
        switch (token.type) {
          case "directive":
            this.directives.add(token.source, (offset, message, warning) => {
              const pos = getErrorPos(token);
              pos[0] += offset;
              this.onError(pos, "BAD_DIRECTIVE", message, warning);
            });
            this.prelude.push(token.source);
            this.atDirectives = true;
            break;
          case "document": {
            const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
            if (this.atDirectives && !doc.directives.docStart)
              this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
            this.decorate(doc, false);
            if (this.doc)
              yield this.doc;
            this.doc = doc;
            this.atDirectives = false;
            break;
          }
          case "byte-order-mark":
          case "space":
            break;
          case "comment":
          case "newline":
            this.prelude.push(token.source);
            break;
          case "error": {
            const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
            const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
            if (this.atDirectives || !this.doc)
              this.errors.push(error);
            else
              this.doc.errors.push(error);
            break;
          }
          case "doc-end": {
            if (!this.doc) {
              const msg = "Unexpected doc-end without preceding document";
              this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
              break;
            }
            this.doc.directives.docEnd = true;
            const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
            this.decorate(this.doc, true);
            if (end.comment) {
              const dc = this.doc.comment;
              this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
            }
            this.doc.range[2] = end.offset;
            break;
          }
          default:
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
        }
      }
      /**
       * Call at end of input to yield any remaining document.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *end(forceDoc = false, endOffset = -1) {
        if (this.doc) {
          this.decorate(this.doc, true);
          yield this.doc;
          this.doc = null;
        } else if (forceDoc) {
          const opts = Object.assign({ _directives: this.directives }, this.options);
          const doc = new Document.Document(void 0, opts);
          if (this.atDirectives)
            this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
          doc.range = [0, endOffset, endOffset];
          this.decorate(doc, false);
          yield doc;
        }
      }
    };
    exports.Composer = Composer;
  }
});

// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS({
  "node_modules/yaml/dist/parse/cst-scalar.js"(exports) {
    "use strict";
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    var errors = require_errors();
    var stringifyString = require_stringifyString();
    function resolveAsScalar(token, strict = true, onError) {
      if (token) {
        const _onError = (pos, code2, message) => {
          const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
          if (onError)
            onError(offset, code2, message);
          else
            throw new errors.YAMLParseError([offset, offset + 1], code2, message);
        };
        switch (token.type) {
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
          case "block-scalar":
            return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
        }
      }
      return null;
    }
    function createScalarToken(value, context) {
      const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey,
        indent: indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      const end = context.end ?? [
        { type: "newline", offset: -1, indent, source: "\n" }
      ];
      switch (source[0]) {
        case "|":
        case ">": {
          const he = source.indexOf("\n");
          const head = source.substring(0, he);
          const body = source.substring(he + 1) + "\n";
          const props = [
            { type: "block-scalar-header", offset, indent, source: head }
          ];
          if (!addEndtoBlockProps(props, end))
            props.push({ type: "newline", offset: -1, indent, source: "\n" });
          return { type: "block-scalar", offset, indent, props, source: body };
        }
        case '"':
          return { type: "double-quoted-scalar", offset, indent, source, end };
        case "'":
          return { type: "single-quoted-scalar", offset, indent, source, end };
        default:
          return { type: "scalar", offset, indent, source, end };
      }
    }
    function setScalarValue(token, value, context = {}) {
      let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
      let indent = "indent" in token ? token.indent : null;
      if (afterKey && typeof indent === "number")
        indent += 2;
      if (!type)
        switch (token.type) {
          case "single-quoted-scalar":
            type = "QUOTE_SINGLE";
            break;
          case "double-quoted-scalar":
            type = "QUOTE_DOUBLE";
            break;
          case "block-scalar": {
            const header = token.props[0];
            if (header.type !== "block-scalar-header")
              throw new Error("Invalid block scalar header");
            type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
            break;
          }
          default:
            type = "PLAIN";
        }
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey: implicitKey || indent === null,
        indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      switch (source[0]) {
        case "|":
        case ">":
          setBlockScalarValue(token, source);
          break;
        case '"':
          setFlowScalarValue(token, source, "double-quoted-scalar");
          break;
        case "'":
          setFlowScalarValue(token, source, "single-quoted-scalar");
          break;
        default:
          setFlowScalarValue(token, source, "scalar");
      }
    }
    function setBlockScalarValue(token, source) {
      const he = source.indexOf("\n");
      const head = source.substring(0, he);
      const body = source.substring(he + 1) + "\n";
      if (token.type === "block-scalar") {
        const header = token.props[0];
        if (header.type !== "block-scalar-header")
          throw new Error("Invalid block scalar header");
        header.source = head;
        token.source = body;
      } else {
        const { offset } = token;
        const indent = "indent" in token ? token.indent : -1;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
          props.push({ type: "newline", offset: -1, indent, source: "\n" });
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type: "block-scalar", indent, props, source: body });
      }
    }
    function addEndtoBlockProps(props, end) {
      if (end)
        for (const st of end)
          switch (st.type) {
            case "space":
            case "comment":
              props.push(st);
              break;
            case "newline":
              props.push(st);
              return true;
          }
      return false;
    }
    function setFlowScalarValue(token, source, type) {
      switch (token.type) {
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          token.type = type;
          token.source = source;
          break;
        case "block-scalar": {
          const end = token.props.slice(1);
          let oa = source.length;
          if (token.props[0].type === "block-scalar-header")
            oa -= token.props[0].source.length;
          for (const tok of end)
            tok.offset += oa;
          delete token.props;
          Object.assign(token, { type, source, end });
          break;
        }
        case "block-map":
        case "block-seq": {
          const offset = token.offset + source.length;
          const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
          delete token.items;
          Object.assign(token, { type, source, end: [nl] });
          break;
        }
        default: {
          const indent = "indent" in token ? token.indent : -1;
          const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
          for (const key of Object.keys(token))
            if (key !== "type" && key !== "offset")
              delete token[key];
          Object.assign(token, { type, indent, source, end });
        }
      }
    }
    exports.createScalarToken = createScalarToken;
    exports.resolveAsScalar = resolveAsScalar;
    exports.setScalarValue = setScalarValue;
  }
});

// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS({
  "node_modules/yaml/dist/parse/cst-stringify.js"(exports) {
    "use strict";
    var stringify = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
    function stringifyToken(token) {
      switch (token.type) {
        case "block-scalar": {
          let res = "";
          for (const tok of token.props)
            res += stringifyToken(tok);
          return res + token.source;
        }
        case "block-map":
        case "block-seq": {
          let res = "";
          for (const item of token.items)
            res += stringifyItem(item);
          return res;
        }
        case "flow-collection": {
          let res = token.start.source;
          for (const item of token.items)
            res += stringifyItem(item);
          for (const st of token.end)
            res += st.source;
          return res;
        }
        case "document": {
          let res = stringifyItem(token);
          if (token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
        default: {
          let res = token.source;
          if ("end" in token && token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
      }
    }
    function stringifyItem({ start, key, sep, value }) {
      let res = "";
      for (const st of start)
        res += st.source;
      if (key)
        res += stringifyToken(key);
      if (sep)
        for (const st of sep)
          res += st.source;
      if (value)
        res += stringifyToken(value);
      return res;
    }
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS({
  "node_modules/yaml/dist/parse/cst-visit.js"(exports) {
    "use strict";
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove item");
    function visit(cst, visitor) {
      if ("type" in cst && cst.type === "document")
        cst = { start: cst.start, value: cst.value };
      _visit(Object.freeze([]), cst, visitor);
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    visit.itemAtPath = (cst, path32) => {
      let item = cst;
      for (const [field2, index] of path32) {
        const tok = item?.[field2];
        if (tok && "items" in tok) {
          item = tok.items[index];
        } else
          return void 0;
      }
      return item;
    };
    visit.parentCollection = (cst, path32) => {
      const parent = visit.itemAtPath(cst, path32.slice(0, -1));
      const field2 = path32[path32.length - 1][0];
      const coll = parent?.[field2];
      if (coll && "items" in coll)
        return coll;
      throw new Error("Parent collection not found");
    };
    function _visit(path32, item, visitor) {
      let ctrl = visitor(item, path32);
      if (typeof ctrl === "symbol")
        return ctrl;
      for (const field2 of ["key", "value"]) {
        const token = item[field2];
        if (token && "items" in token) {
          for (let i = 0; i < token.items.length; ++i) {
            const ci = _visit(Object.freeze(path32.concat([[field2, i]])), token.items[i], visitor);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              token.items.splice(i, 1);
              i -= 1;
            }
          }
          if (typeof ctrl === "function" && field2 === "key")
            ctrl = ctrl(item, path32);
        }
      }
      return typeof ctrl === "function" ? ctrl(item, path32) : ctrl;
    }
    exports.visit = visit;
  }
});

// node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS({
  "node_modules/yaml/dist/parse/cst.js"(exports) {
    "use strict";
    var cstScalar = require_cst_scalar();
    var cstStringify = require_cst_stringify();
    var cstVisit = require_cst_visit();
    var BOM = "\uFEFF";
    var DOCUMENT = "";
    var FLOW_END = "";
    var SCALAR = "";
    var isCollection = (token) => !!token && "items" in token;
    var isScalar = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
    function prettyToken(token) {
      switch (token) {
        case BOM:
          return "<BOM>";
        case DOCUMENT:
          return "<DOC>";
        case FLOW_END:
          return "<FLOW_END>";
        case SCALAR:
          return "<SCALAR>";
        default:
          return JSON.stringify(token);
      }
    }
    function tokenType(source) {
      switch (source) {
        case BOM:
          return "byte-order-mark";
        case DOCUMENT:
          return "doc-mode";
        case FLOW_END:
          return "flow-error-end";
        case SCALAR:
          return "scalar";
        case "---":
          return "doc-start";
        case "...":
          return "doc-end";
        case "":
        case "\n":
        case "\r\n":
          return "newline";
        case "-":
          return "seq-item-ind";
        case "?":
          return "explicit-key-ind";
        case ":":
          return "map-value-ind";
        case "{":
          return "flow-map-start";
        case "}":
          return "flow-map-end";
        case "[":
          return "flow-seq-start";
        case "]":
          return "flow-seq-end";
        case ",":
          return "comma";
      }
      switch (source[0]) {
        case " ":
        case "	":
          return "space";
        case "#":
          return "comment";
        case "%":
          return "directive-line";
        case "*":
          return "alias";
        case "&":
          return "anchor";
        case "!":
          return "tag";
        case "'":
          return "single-quoted-scalar";
        case '"':
          return "double-quoted-scalar";
        case "|":
        case ">":
          return "block-scalar-header";
      }
      return null;
    }
    exports.createScalarToken = cstScalar.createScalarToken;
    exports.resolveAsScalar = cstScalar.resolveAsScalar;
    exports.setScalarValue = cstScalar.setScalarValue;
    exports.stringify = cstStringify.stringify;
    exports.visit = cstVisit.visit;
    exports.BOM = BOM;
    exports.DOCUMENT = DOCUMENT;
    exports.FLOW_END = FLOW_END;
    exports.SCALAR = SCALAR;
    exports.isCollection = isCollection;
    exports.isScalar = isScalar;
    exports.prettyToken = prettyToken;
    exports.tokenType = tokenType;
  }
});

// node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS({
  "node_modules/yaml/dist/parse/lexer.js"(exports) {
    "use strict";
    var cst = require_cst();
    function isEmpty(ch) {
      switch (ch) {
        case void 0:
        case " ":
        case "\n":
        case "\r":
        case "	":
          return true;
        default:
          return false;
      }
    }
    var hexDigits = new Set("0123456789ABCDEFabcdef");
    var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
    var flowIndicatorChars = new Set(",[]{}");
    var invalidAnchorChars = new Set(" ,[]{}\n\r	");
    var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
    var Lexer = class {
      constructor() {
        this.atEnd = false;
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        this.buffer = "";
        this.flowKey = false;
        this.flowLevel = 0;
        this.indentNext = 0;
        this.indentValue = 0;
        this.lineEndPos = null;
        this.next = null;
        this.pos = 0;
      }
      /**
       * Generate YAML tokens from the `source` string. If `incomplete`,
       * a part of the last line may be left as a buffer for the next call.
       *
       * @returns A generator of lexical tokens
       */
      *lex(source, incomplete = false) {
        if (source) {
          if (typeof source !== "string")
            throw TypeError("source is not a string");
          this.buffer = this.buffer ? this.buffer + source : source;
          this.lineEndPos = null;
        }
        this.atEnd = !incomplete;
        let next = this.next ?? "stream";
        while (next && (incomplete || this.hasChars(1)))
          next = yield* this.parseNext(next);
      }
      atLineEnd() {
        let i = this.pos;
        let ch = this.buffer[i];
        while (ch === " " || ch === "	")
          ch = this.buffer[++i];
        if (!ch || ch === "#" || ch === "\n")
          return true;
        if (ch === "\r")
          return this.buffer[i + 1] === "\n";
        return false;
      }
      charAt(n) {
        return this.buffer[this.pos + n];
      }
      continueScalar(offset) {
        let ch = this.buffer[offset];
        if (this.indentNext > 0) {
          let indent = 0;
          while (ch === " ")
            ch = this.buffer[++indent + offset];
          if (ch === "\r") {
            const next = this.buffer[indent + offset + 1];
            if (next === "\n" || !next && !this.atEnd)
              return offset + indent + 1;
          }
          return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
        }
        if (ch === "-" || ch === ".") {
          const dt = this.buffer.substr(offset, 3);
          if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
            return -1;
        }
        return offset;
      }
      getLine() {
        let end = this.lineEndPos;
        if (typeof end !== "number" || end !== -1 && end < this.pos) {
          end = this.buffer.indexOf("\n", this.pos);
          this.lineEndPos = end;
        }
        if (end === -1)
          return this.atEnd ? this.buffer.substring(this.pos) : null;
        if (this.buffer[end - 1] === "\r")
          end -= 1;
        return this.buffer.substring(this.pos, end);
      }
      hasChars(n) {
        return this.pos + n <= this.buffer.length;
      }
      setNext(state) {
        this.buffer = this.buffer.substring(this.pos);
        this.pos = 0;
        this.lineEndPos = null;
        this.next = state;
        return null;
      }
      peek(n) {
        return this.buffer.substr(this.pos, n);
      }
      *parseNext(next) {
        switch (next) {
          case "stream":
            return yield* this.parseStream();
          case "line-start":
            return yield* this.parseLineStart();
          case "block-start":
            return yield* this.parseBlockStart();
          case "doc":
            return yield* this.parseDocument();
          case "flow":
            return yield* this.parseFlowCollection();
          case "quoted-scalar":
            return yield* this.parseQuotedScalar();
          case "block-scalar":
            return yield* this.parseBlockScalar();
          case "plain-scalar":
            return yield* this.parsePlainScalar();
        }
      }
      *parseStream() {
        let line = this.getLine();
        if (line === null)
          return this.setNext("stream");
        if (line[0] === cst.BOM) {
          yield* this.pushCount(1);
          line = line.substring(1);
        }
        if (line[0] === "%") {
          let dirEnd = line.length;
          let cs = line.indexOf("#");
          while (cs !== -1) {
            const ch = line[cs - 1];
            if (ch === " " || ch === "	") {
              dirEnd = cs - 1;
              break;
            } else {
              cs = line.indexOf("#", cs + 1);
            }
          }
          while (true) {
            const ch = line[dirEnd - 1];
            if (ch === " " || ch === "	")
              dirEnd -= 1;
            else
              break;
          }
          const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
          yield* this.pushCount(line.length - n);
          this.pushNewline();
          return "stream";
        }
        if (this.atLineEnd()) {
          const sp = yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - sp);
          yield* this.pushNewline();
          return "stream";
        }
        yield cst.DOCUMENT;
        return yield* this.parseLineStart();
      }
      *parseLineStart() {
        const ch = this.charAt(0);
        if (!ch && !this.atEnd)
          return this.setNext("line-start");
        if (ch === "-" || ch === ".") {
          if (!this.atEnd && !this.hasChars(4))
            return this.setNext("line-start");
          const s = this.peek(3);
          if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
            yield* this.pushCount(3);
            this.indentValue = 0;
            this.indentNext = 0;
            return s === "---" ? "doc" : "stream";
          }
        }
        this.indentValue = yield* this.pushSpaces(false);
        if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
          this.indentNext = this.indentValue;
        return yield* this.parseBlockStart();
      }
      *parseBlockStart() {
        const [ch0, ch1] = this.peek(2);
        if (!ch1 && !this.atEnd)
          return this.setNext("block-start");
        if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
          const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
          this.indentNext = this.indentValue + 1;
          this.indentValue += n;
          return "block-start";
        }
        return "doc";
      }
      *parseDocument() {
        yield* this.pushSpaces(true);
        const line = this.getLine();
        if (line === null)
          return this.setNext("doc");
        let n = yield* this.pushIndicators();
        switch (line[n]) {
          case "#":
            yield* this.pushCount(line.length - n);
          // fallthrough
          case void 0:
            yield* this.pushNewline();
            return yield* this.parseLineStart();
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel = 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            return "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "doc";
          case '"':
          case "'":
            return yield* this.parseQuotedScalar();
          case "|":
          case ">":
            n += yield* this.parseBlockScalarHeader();
            n += yield* this.pushSpaces(true);
            yield* this.pushCount(line.length - n);
            yield* this.pushNewline();
            return yield* this.parseBlockScalar();
          default:
            return yield* this.parsePlainScalar();
        }
      }
      *parseFlowCollection() {
        let nl, sp;
        let indent = -1;
        do {
          nl = yield* this.pushNewline();
          if (nl > 0) {
            sp = yield* this.pushSpaces(false);
            this.indentValue = indent = sp;
          } else {
            sp = 0;
          }
          sp += yield* this.pushSpaces(true);
        } while (nl + sp > 0);
        const line = this.getLine();
        if (line === null)
          return this.setNext("flow");
        if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
          const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
          if (!atFlowEndMarker) {
            this.flowLevel = 0;
            yield cst.FLOW_END;
            return yield* this.parseLineStart();
          }
        }
        let n = 0;
        while (line[n] === ",") {
          n += yield* this.pushCount(1);
          n += yield* this.pushSpaces(true);
          this.flowKey = false;
        }
        n += yield* this.pushIndicators();
        switch (line[n]) {
          case void 0:
            return "flow";
          case "#":
            yield* this.pushCount(line.length - n);
            return "flow";
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel += 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            this.flowKey = true;
            this.flowLevel -= 1;
            return this.flowLevel ? "flow" : "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "flow";
          case '"':
          case "'":
            this.flowKey = true;
            return yield* this.parseQuotedScalar();
          case ":": {
            const next = this.charAt(1);
            if (this.flowKey || isEmpty(next) || next === ",") {
              this.flowKey = false;
              yield* this.pushCount(1);
              yield* this.pushSpaces(true);
              return "flow";
            }
          }
          // fallthrough
          default:
            this.flowKey = false;
            return yield* this.parsePlainScalar();
        }
      }
      *parseQuotedScalar() {
        const quote = this.charAt(0);
        let end = this.buffer.indexOf(quote, this.pos + 1);
        if (quote === "'") {
          while (end !== -1 && this.buffer[end + 1] === "'")
            end = this.buffer.indexOf("'", end + 2);
        } else {
          while (end !== -1) {
            let n = 0;
            while (this.buffer[end - 1 - n] === "\\")
              n += 1;
            if (n % 2 === 0)
              break;
            end = this.buffer.indexOf('"', end + 1);
          }
        }
        const qb = this.buffer.substring(0, end);
        let nl = qb.indexOf("\n", this.pos);
        if (nl !== -1) {
          while (nl !== -1) {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = qb.indexOf("\n", cs);
          }
          if (nl !== -1) {
            end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
          }
        }
        if (end === -1) {
          if (!this.atEnd)
            return this.setNext("quoted-scalar");
          end = this.buffer.length;
        }
        yield* this.pushToIndex(end + 1, false);
        return this.flowLevel ? "flow" : "doc";
      }
      *parseBlockScalarHeader() {
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        let i = this.pos;
        while (true) {
          const ch = this.buffer[++i];
          if (ch === "+")
            this.blockScalarKeep = true;
          else if (ch > "0" && ch <= "9")
            this.blockScalarIndent = Number(ch) - 1;
          else if (ch !== "-")
            break;
        }
        return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
      }
      *parseBlockScalar() {
        let nl = this.pos - 1;
        let indent = 0;
        let ch;
        loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case "\n":
              nl = i2;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i2 + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === "\n")
                break;
            }
            // fallthrough
            default:
              break loop;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("block-scalar");
        if (indent >= this.indentNext) {
          if (this.blockScalarIndent === -1)
            this.indentNext = indent;
          else {
            this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
          }
          do {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = this.buffer.indexOf("\n", cs);
          } while (nl !== -1);
          if (nl === -1) {
            if (!this.atEnd)
              return this.setNext("block-scalar");
            nl = this.buffer.length;
          }
        }
        let i = nl + 1;
        ch = this.buffer[i];
        while (ch === " ")
          ch = this.buffer[++i];
        if (ch === "	") {
          while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
            ch = this.buffer[++i];
          nl = i - 1;
        } else if (!this.blockScalarKeep) {
          do {
            let i2 = nl - 1;
            let ch2 = this.buffer[i2];
            if (ch2 === "\r")
              ch2 = this.buffer[--i2];
            const lastChar = i2;
            while (ch2 === " ")
              ch2 = this.buffer[--i2];
            if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
              nl = i2;
            else
              break;
          } while (true);
        }
        yield cst.SCALAR;
        yield* this.pushToIndex(nl + 1, true);
        return yield* this.parseLineStart();
      }
      *parsePlainScalar() {
        const inFlow = this.flowLevel > 0;
        let end = this.pos - 1;
        let i = this.pos - 1;
        let ch;
        while (ch = this.buffer[++i]) {
          if (ch === ":") {
            const next = this.buffer[i + 1];
            if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
              break;
            end = i;
          } else if (isEmpty(ch)) {
            let next = this.buffer[i + 1];
            if (ch === "\r") {
              if (next === "\n") {
                i += 1;
                ch = "\n";
                next = this.buffer[i + 1];
              } else
                end = i;
            }
            if (next === "#" || inFlow && flowIndicatorChars.has(next))
              break;
            if (ch === "\n") {
              const cs = this.continueScalar(i + 1);
              if (cs === -1)
                break;
              i = Math.max(i, cs - 2);
            }
          } else {
            if (inFlow && flowIndicatorChars.has(ch))
              break;
            end = i;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("plain-scalar");
        yield cst.SCALAR;
        yield* this.pushToIndex(end + 1, true);
        return inFlow ? "flow" : "doc";
      }
      *pushCount(n) {
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos += n;
          return n;
        }
        return 0;
      }
      *pushToIndex(i, allowEmpty) {
        const s = this.buffer.slice(this.pos, i);
        if (s) {
          yield s;
          this.pos += s.length;
          return s.length;
        } else if (allowEmpty)
          yield "";
        return 0;
      }
      *pushIndicators() {
        let n = 0;
        loop: while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            // this is an error
            case "?":
            // this is an error outside flow collections
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
        return n;
      }
      *pushTag() {
        if (this.charAt(1) === "<") {
          let i = this.pos + 2;
          let ch = this.buffer[i];
          while (!isEmpty(ch) && ch !== ">")
            ch = this.buffer[++i];
          return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
        } else {
          let i = this.pos + 1;
          let ch = this.buffer[i];
          while (ch) {
            if (tagChars.has(ch))
              ch = this.buffer[++i];
            else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
              ch = this.buffer[i += 3];
            } else
              break;
          }
          return yield* this.pushToIndex(i, false);
        }
      }
      *pushNewline() {
        const ch = this.buffer[this.pos];
        if (ch === "\n")
          return yield* this.pushCount(1);
        else if (ch === "\r" && this.charAt(1) === "\n")
          return yield* this.pushCount(2);
        else
          return 0;
      }
      *pushSpaces(allowTabs) {
        let i = this.pos - 1;
        let ch;
        do {
          ch = this.buffer[++i];
        } while (ch === " " || allowTabs && ch === "	");
        const n = i - this.pos;
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos = i;
        }
        return n;
      }
      *pushUntil(test) {
        let i = this.pos;
        let ch = this.buffer[i];
        while (!test(ch))
          ch = this.buffer[++i];
        return yield* this.pushToIndex(i, false);
      }
    };
    exports.Lexer = Lexer;
  }
});

// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS({
  "node_modules/yaml/dist/parse/line-counter.js"(exports) {
    "use strict";
    var LineCounter = class {
      constructor() {
        this.lineStarts = [];
        this.addNewLine = (offset) => this.lineStarts.push(offset);
        this.linePos = (offset) => {
          let low = 0;
          let high = this.lineStarts.length;
          while (low < high) {
            const mid = low + high >> 1;
            if (this.lineStarts[mid] < offset)
              low = mid + 1;
            else
              high = mid;
          }
          if (this.lineStarts[low] === offset)
            return { line: low + 1, col: 1 };
          if (low === 0)
            return { line: 0, col: offset };
          const start = this.lineStarts[low - 1];
          return { line: low, col: offset - start + 1 };
        };
      }
    };
    exports.LineCounter = LineCounter;
  }
});

// node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS({
  "node_modules/yaml/dist/parse/parser.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var cst = require_cst();
    var lexer = require_lexer();
    function includesToken(list, type) {
      for (let i = 0; i < list.length; ++i)
        if (list[i].type === type)
          return true;
      return false;
    }
    function findNonEmptyIndex(list) {
      for (let i = 0; i < list.length; ++i) {
        switch (list[i].type) {
          case "space":
          case "comment":
          case "newline":
            break;
          default:
            return i;
        }
      }
      return -1;
    }
    function isFlowToken(token) {
      switch (token?.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "flow-collection":
          return true;
        default:
          return false;
      }
    }
    function getPrevProps(parent) {
      switch (parent.type) {
        case "document":
          return parent.start;
        case "block-map": {
          const it = parent.items[parent.items.length - 1];
          return it.sep ?? it.start;
        }
        case "block-seq":
          return parent.items[parent.items.length - 1].start;
        /* istanbul ignore next should not happen */
        default:
          return [];
      }
    }
    function getFirstKeyStartProps(prev) {
      if (prev.length === 0)
        return [];
      let i = prev.length;
      loop: while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
      while (prev[++i]?.type === "space") {
      }
      return prev.splice(i, prev.length);
    }
    function arrayPushArray(target, source) {
      if (source.length < 1e5)
        Array.prototype.push.apply(target, source);
      else
        for (let i = 0; i < source.length; ++i)
          target.push(source[i]);
    }
    function fixFlowSeqItems(fc) {
      if (fc.start.type === "flow-seq-start") {
        for (const it of fc.items) {
          if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
            if (it.key)
              it.value = it.key;
            delete it.key;
            if (isFlowToken(it.value)) {
              if (it.value.end)
                arrayPushArray(it.value.end, it.sep);
              else
                it.value.end = it.sep;
            } else
              arrayPushArray(it.start, it.sep);
            delete it.sep;
          }
        }
      }
    }
    var Parser = class {
      /**
       * @param onNewLine - If defined, called separately with the start position of
       *   each new line (in `parse()`, including the start of input).
       */
      constructor(onNewLine) {
        this.atNewLine = true;
        this.atScalar = false;
        this.indent = 0;
        this.offset = 0;
        this.onKeyLine = false;
        this.stack = [];
        this.source = "";
        this.type = "";
        this.lexer = new lexer.Lexer();
        this.onNewLine = onNewLine;
      }
      /**
       * Parse `source` as a YAML stream.
       * If `incomplete`, a part of the last line may be left as a buffer for the next call.
       *
       * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
       *
       * @returns A generator of tokens representing each directive, document, and other structure.
       */
      *parse(source, incomplete = false) {
        if (this.onNewLine && this.offset === 0)
          this.onNewLine(0);
        for (const lexeme of this.lexer.lex(source, incomplete))
          yield* this.next(lexeme);
        if (!incomplete)
          yield* this.end();
      }
      /**
       * Advance the parser by the `source` of one lexical token.
       */
      *next(source) {
        this.source = source;
        if (node_process.env.LOG_TOKENS)
          console.log("|", cst.prettyToken(source));
        if (this.atScalar) {
          this.atScalar = false;
          yield* this.step();
          this.offset += source.length;
          return;
        }
        const type = cst.tokenType(source);
        if (!type) {
          const message = `Not a YAML token: ${source}`;
          yield* this.pop({ type: "error", offset: this.offset, message, source });
          this.offset += source.length;
        } else if (type === "scalar") {
          this.atNewLine = false;
          this.atScalar = true;
          this.type = "scalar";
        } else {
          this.type = type;
          yield* this.step();
          switch (type) {
            case "newline":
              this.atNewLine = true;
              this.indent = 0;
              if (this.onNewLine)
                this.onNewLine(this.offset + source.length);
              break;
            case "space":
              if (this.atNewLine && source[0] === " ")
                this.indent += source.length;
              break;
            case "explicit-key-ind":
            case "map-value-ind":
            case "seq-item-ind":
              if (this.atNewLine)
                this.indent += source.length;
              break;
            case "doc-mode":
            case "flow-error-end":
              return;
            default:
              this.atNewLine = false;
          }
          this.offset += source.length;
        }
      }
      /** Call at end of input to push out any remaining constructions */
      *end() {
        while (this.stack.length > 0)
          yield* this.pop();
      }
      get sourceToken() {
        const st = {
          type: this.type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
        return st;
      }
      *step() {
        const top = this.peek(1);
        if (this.type === "doc-end" && top?.type !== "doc-end") {
          while (this.stack.length > 0)
            yield* this.pop();
          this.stack.push({
            type: "doc-end",
            offset: this.offset,
            source: this.source
          });
          return;
        }
        if (!top)
          return yield* this.stream();
        switch (top.type) {
          case "document":
            return yield* this.document(top);
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return yield* this.scalar(top);
          case "block-scalar":
            return yield* this.blockScalar(top);
          case "block-map":
            return yield* this.blockMap(top);
          case "block-seq":
            return yield* this.blockSequence(top);
          case "flow-collection":
            return yield* this.flowCollection(top);
          case "doc-end":
            return yield* this.documentEnd(top);
        }
        yield* this.pop();
      }
      peek(n) {
        return this.stack[this.stack.length - n];
      }
      *pop(error) {
        const token = error ?? this.stack.pop();
        if (!token) {
          const message = "Tried to pop an empty stack";
          yield { type: "error", offset: this.offset, source: "", message };
        } else if (this.stack.length === 0) {
          yield token;
        } else {
          const top = this.peek(1);
          if (token.type === "block-scalar") {
            token.indent = "indent" in top ? top.indent : 0;
          } else if (token.type === "flow-collection" && top.type === "document") {
            token.indent = 0;
          }
          if (token.type === "flow-collection")
            fixFlowSeqItems(token);
          switch (top.type) {
            case "document":
              top.value = token;
              break;
            case "block-scalar":
              top.props.push(token);
              break;
            case "block-map": {
              const it = top.items[top.items.length - 1];
              if (it.value) {
                top.items.push({ start: [], key: token, sep: [] });
                this.onKeyLine = true;
                return;
              } else if (it.sep) {
                it.value = token;
              } else {
                Object.assign(it, { key: token, sep: [] });
                this.onKeyLine = !it.explicitKey;
                return;
              }
              break;
            }
            case "block-seq": {
              const it = top.items[top.items.length - 1];
              if (it.value)
                top.items.push({ start: [], value: token });
              else
                it.value = token;
              break;
            }
            case "flow-collection": {
              const it = top.items[top.items.length - 1];
              if (!it || it.value)
                top.items.push({ start: [], key: token, sep: [] });
              else if (it.sep)
                it.value = token;
              else
                Object.assign(it, { key: token, sep: [] });
              return;
            }
            /* istanbul ignore next should not happen */
            default:
              yield* this.pop();
              yield* this.pop(token);
          }
          if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
            const last = token.items[token.items.length - 1];
            if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
              if (top.type === "document")
                top.end = last.start;
              else
                top.items.push({ start: last.start });
              token.items.splice(-1, 1);
            }
          }
        }
      }
      *stream() {
        switch (this.type) {
          case "directive-line":
            yield { type: "directive", offset: this.offset, source: this.source };
            return;
          case "byte-order-mark":
          case "space":
          case "comment":
          case "newline":
            yield this.sourceToken;
            return;
          case "doc-mode":
          case "doc-start": {
            const doc = {
              type: "document",
              offset: this.offset,
              start: []
            };
            if (this.type === "doc-start")
              doc.start.push(this.sourceToken);
            this.stack.push(doc);
            return;
          }
        }
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML stream`,
          source: this.source
        };
      }
      *document(doc) {
        if (doc.value)
          return yield* this.lineEnd(doc);
        switch (this.type) {
          case "doc-start": {
            if (findNonEmptyIndex(doc.start) !== -1) {
              yield* this.pop();
              yield* this.step();
            } else
              doc.start.push(this.sourceToken);
            return;
          }
          case "anchor":
          case "tag":
          case "space":
          case "comment":
          case "newline":
            doc.start.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(doc);
        if (bv)
          this.stack.push(bv);
        else {
          yield {
            type: "error",
            offset: this.offset,
            message: `Unexpected ${this.type} token in YAML document`,
            source: this.source
          };
        }
      }
      *scalar(scalar) {
        if (this.type === "map-value-ind") {
          const prev = getPrevProps(this.peek(2));
          const start = getFirstKeyStartProps(prev);
          let sep;
          if (scalar.end) {
            sep = scalar.end;
            sep.push(this.sourceToken);
            delete scalar.end;
          } else
            sep = [this.sourceToken];
          const map = {
            type: "block-map",
            offset: scalar.offset,
            indent: scalar.indent,
            items: [{ start, key: scalar, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else
          yield* this.lineEnd(scalar);
      }
      *blockScalar(scalar) {
        switch (this.type) {
          case "space":
          case "comment":
          case "newline":
            scalar.props.push(this.sourceToken);
            return;
          case "scalar":
            scalar.source = this.source;
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine) {
              let nl = this.source.indexOf("\n") + 1;
              while (nl !== 0) {
                this.onNewLine(this.offset + nl);
                nl = this.source.indexOf("\n", nl) + 1;
              }
            }
            yield* this.pop();
            break;
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.step();
        }
      }
      *blockMap(map) {
        const it = map.items[map.items.length - 1];
        switch (this.type) {
          case "newline":
            this.onKeyLine = false;
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "space":
          case "comment":
            if (it.value) {
              map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              if (this.atIndentedComment(it.start, map.indent)) {
                const prev = map.items[map.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  map.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
        }
        if (this.indent >= map.indent) {
          const atMapIndent = !this.onKeyLine && this.indent === map.indent;
          const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
          let start = [];
          if (atNextItem && it.sep && !it.value) {
            const nl = [];
            for (let i = 0; i < it.sep.length; ++i) {
              const st = it.sep[i];
              switch (st.type) {
                case "newline":
                  nl.push(i);
                  break;
                case "space":
                  break;
                case "comment":
                  if (st.indent > map.indent)
                    nl.length = 0;
                  break;
                default:
                  nl.length = 0;
              }
            }
            if (nl.length >= 2)
              start = it.sep.splice(nl[1]);
          }
          switch (this.type) {
            case "anchor":
            case "tag":
              if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start });
                this.onKeyLine = true;
              } else if (it.sep) {
                it.sep.push(this.sourceToken);
              } else {
                it.start.push(this.sourceToken);
              }
              return;
            case "explicit-key-ind":
              if (!it.sep && !it.explicitKey) {
                it.start.push(this.sourceToken);
                it.explicitKey = true;
              } else if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start, explicitKey: true });
              } else {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [this.sourceToken], explicitKey: true }]
                });
              }
              this.onKeyLine = true;
              return;
            case "map-value-ind":
              if (it.explicitKey) {
                if (!it.sep) {
                  if (includesToken(it.start, "newline")) {
                    Object.assign(it, { key: null, sep: [this.sourceToken] });
                  } else {
                    const start2 = getFirstKeyStartProps(it.start);
                    this.stack.push({
                      type: "block-map",
                      offset: this.offset,
                      indent: this.indent,
                      items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                    });
                  }
                } else if (it.value) {
                  map.items.push({ start: [], key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                  const start2 = getFirstKeyStartProps(it.start);
                  const key = it.key;
                  const sep = it.sep;
                  sep.push(this.sourceToken);
                  delete it.key;
                  delete it.sep;
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key, sep }]
                  });
                } else if (start.length > 0) {
                  it.sep = it.sep.concat(start, this.sourceToken);
                } else {
                  it.sep.push(this.sourceToken);
                }
              } else {
                if (!it.sep) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else if (it.value || atNextItem) {
                  map.items.push({ start, key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: [], key: null, sep: [this.sourceToken] }]
                  });
                } else {
                  it.sep.push(this.sourceToken);
                }
              }
              this.onKeyLine = true;
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs35 = this.flowScalar(this.type);
              if (atNextItem || it.value) {
                map.items.push({ start, key: fs35, sep: [] });
                this.onKeyLine = true;
              } else if (it.sep) {
                this.stack.push(fs35);
              } else {
                Object.assign(it, { key: fs35, sep: [] });
                this.onKeyLine = true;
              }
              return;
            }
            default: {
              const bv = this.startBlockValue(map);
              if (bv) {
                if (bv.type === "block-seq") {
                  if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                    yield* this.pop({
                      type: "error",
                      offset: this.offset,
                      message: "Unexpected block-seq-ind on same line with key",
                      source: this.source
                    });
                    return;
                  }
                } else if (atMapIndent) {
                  map.items.push({ start });
                }
                this.stack.push(bv);
                return;
              }
            }
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *blockSequence(seq) {
        const it = seq.items[seq.items.length - 1];
        switch (this.type) {
          case "newline":
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                seq.items.push({ start: [this.sourceToken] });
            } else
              it.start.push(this.sourceToken);
            return;
          case "space":
          case "comment":
            if (it.value)
              seq.items.push({ start: [this.sourceToken] });
            else {
              if (this.atIndentedComment(it.start, seq.indent)) {
                const prev = seq.items[seq.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  seq.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
          case "anchor":
          case "tag":
            if (it.value || this.indent <= seq.indent)
              break;
            it.start.push(this.sourceToken);
            return;
          case "seq-item-ind":
            if (this.indent !== seq.indent)
              break;
            if (it.value || includesToken(it.start, "seq-item-ind"))
              seq.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
        }
        if (this.indent > seq.indent) {
          const bv = this.startBlockValue(seq);
          if (bv) {
            this.stack.push(bv);
            return;
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *flowCollection(fc) {
        const it = fc.items[fc.items.length - 1];
        if (this.type === "flow-error-end") {
          let top;
          do {
            yield* this.pop();
            top = this.peek(1);
          } while (top?.type === "flow-collection");
        } else if (fc.end.length === 0) {
          switch (this.type) {
            case "comma":
            case "explicit-key-ind":
              if (!it || it.sep)
                fc.items.push({ start: [this.sourceToken] });
              else
                it.start.push(this.sourceToken);
              return;
            case "map-value-ind":
              if (!it || it.value)
                fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              return;
            case "space":
            case "comment":
            case "newline":
            case "anchor":
            case "tag":
              if (!it || it.value)
                fc.items.push({ start: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                it.start.push(this.sourceToken);
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs35 = this.flowScalar(this.type);
              if (!it || it.value)
                fc.items.push({ start: [], key: fs35, sep: [] });
              else if (it.sep)
                this.stack.push(fs35);
              else
                Object.assign(it, { key: fs35, sep: [] });
              return;
            }
            case "flow-map-end":
            case "flow-seq-end":
              fc.end.push(this.sourceToken);
              return;
          }
          const bv = this.startBlockValue(fc);
          if (bv)
            this.stack.push(bv);
          else {
            yield* this.pop();
            yield* this.step();
          }
        } else {
          const parent = this.peek(2);
          if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
            yield* this.pop();
            yield* this.step();
          } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            fixFlowSeqItems(fc);
            const sep = fc.end.splice(1, fc.end.length);
            sep.push(this.sourceToken);
            const map = {
              type: "block-map",
              offset: fc.offset,
              indent: fc.indent,
              items: [{ start, key: fc, sep }]
            };
            this.onKeyLine = true;
            this.stack[this.stack.length - 1] = map;
          } else {
            yield* this.lineEnd(fc);
          }
        }
      }
      flowScalar(type) {
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        return {
          type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
      }
      startBlockValue(parent) {
        switch (this.type) {
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return this.flowScalar(this.type);
          case "block-scalar-header":
            return {
              type: "block-scalar",
              offset: this.offset,
              indent: this.indent,
              props: [this.sourceToken],
              source: ""
            };
          case "flow-map-start":
          case "flow-seq-start":
            return {
              type: "flow-collection",
              offset: this.offset,
              indent: this.indent,
              start: this.sourceToken,
              items: [],
              end: []
            };
          case "seq-item-ind":
            return {
              type: "block-seq",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken] }]
            };
          case "explicit-key-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            start.push(this.sourceToken);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, explicitKey: true }]
            };
          }
          case "map-value-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, key: null, sep: [this.sourceToken] }]
            };
          }
        }
        return null;
      }
      atIndentedComment(start, indent) {
        if (this.type !== "comment")
          return false;
        if (this.indent <= indent)
          return false;
        return start.every((st) => st.type === "newline" || st.type === "space");
      }
      *documentEnd(docEnd) {
        if (this.type !== "doc-mode") {
          if (docEnd.end)
            docEnd.end.push(this.sourceToken);
          else
            docEnd.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
        }
      }
      *lineEnd(token) {
        switch (this.type) {
          case "comma":
          case "doc-start":
          case "doc-end":
          case "flow-seq-end":
          case "flow-map-end":
          case "map-value-ind":
            yield* this.pop();
            yield* this.step();
            break;
          case "newline":
            this.onKeyLine = false;
          // fallthrough
          case "space":
          case "comment":
          default:
            if (token.end)
              token.end.push(this.sourceToken);
            else
              token.end = [this.sourceToken];
            if (this.type === "newline")
              yield* this.pop();
        }
      }
    };
    exports.Parser = Parser;
  }
});

// node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS({
  "node_modules/yaml/dist/public-api.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var errors = require_errors();
    var log = require_log();
    var identity = require_identity();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    function parseOptions(options) {
      const prettyErrors = options.prettyErrors !== false;
      const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter() || null;
      return { lineCounter: lineCounter$1, prettyErrors };
    }
    function parseAllDocuments(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      const docs = Array.from(composer$1.compose(parser$1.parse(source)));
      if (prettyErrors && lineCounter2)
        for (const doc of docs) {
          doc.errors.forEach(errors.prettifyError(source, lineCounter2));
          doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
        }
      if (docs.length > 0)
        return docs;
      return Object.assign([], { empty: true }, composer$1.streamInfo());
    }
    function parseDocument(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      let doc = null;
      for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
        if (!doc)
          doc = _doc;
        else if (doc.options.logLevel !== "silent") {
          doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
          break;
        }
      }
      if (prettyErrors && lineCounter2) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
      }
      return doc;
    }
    function parse(src, reviver, options) {
      let _reviver = void 0;
      if (typeof reviver === "function") {
        _reviver = reviver;
      } else if (options === void 0 && reviver && typeof reviver === "object") {
        options = reviver;
      }
      const doc = parseDocument(src, options);
      if (!doc)
        return null;
      doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
      if (doc.errors.length > 0) {
        if (doc.options.logLevel !== "silent")
          throw doc.errors[0];
        else
          doc.errors = [];
      }
      return doc.toJS(Object.assign({ reviver: _reviver }, options));
    }
    function stringify(value, replacer, options) {
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
      }
      if (typeof options === "string")
        options = options.length;
      if (typeof options === "number") {
        const indent = Math.round(options);
        options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
      }
      if (value === void 0) {
        const { keepUndefined } = options ?? replacer ?? {};
        if (!keepUndefined)
          return void 0;
      }
      if (identity.isDocument(value) && !_replacer)
        return value.toString(options);
      return new Document.Document(value, _replacer, options).toString(options);
    }
    exports.parse = parse;
    exports.parseAllDocuments = parseAllDocuments;
    exports.parseDocument = parseDocument;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/index.js
var require_dist = __commonJS({
  "node_modules/yaml/dist/index.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var Schema = require_Schema();
    var errors = require_errors();
    var Alias = require_Alias();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var cst = require_cst();
    var lexer = require_lexer();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    var publicApi = require_public_api();
    var visit = require_visit();
    exports.Composer = composer.Composer;
    exports.Document = Document.Document;
    exports.Schema = Schema.Schema;
    exports.YAMLError = errors.YAMLError;
    exports.YAMLParseError = errors.YAMLParseError;
    exports.YAMLWarning = errors.YAMLWarning;
    exports.Alias = Alias.Alias;
    exports.isAlias = identity.isAlias;
    exports.isCollection = identity.isCollection;
    exports.isDocument = identity.isDocument;
    exports.isMap = identity.isMap;
    exports.isNode = identity.isNode;
    exports.isPair = identity.isPair;
    exports.isScalar = identity.isScalar;
    exports.isSeq = identity.isSeq;
    exports.Pair = Pair.Pair;
    exports.Scalar = Scalar.Scalar;
    exports.YAMLMap = YAMLMap.YAMLMap;
    exports.YAMLSeq = YAMLSeq.YAMLSeq;
    exports.CST = cst;
    exports.Lexer = lexer.Lexer;
    exports.LineCounter = lineCounter.LineCounter;
    exports.Parser = parser.Parser;
    exports.parse = publicApi.parse;
    exports.parseAllDocuments = publicApi.parseAllDocuments;
    exports.parseDocument = publicApi.parseDocument;
    exports.stringify = publicApi.stringify;
    exports.visit = visit.visit;
    exports.visitAsync = visit.visitAsync;
  }
});

// src/cli.ts
import { parseArgs } from "node:util";

// src/commands/doctor.ts
import fs11 from "node:fs";
import path9 from "node:path";

// src/adapters/claude-code/index.ts
import fs5 from "node:fs";
import path4 from "node:path";

// src/adapters/shared.ts
import crypto2 from "node:crypto";
import fs4 from "node:fs";
import path3 from "node:path";

// src/core/atomic.ts
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
function atomicWrite(file, content, mode) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, `.${path.basename(file)}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`);
  const fd = fs.openSync(tmp, "w", mode);
  try {
    fs.writeFileSync(fd, content);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  try {
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e;
  }
}

// src/core/content.ts
import fs2 from "node:fs";
import path2 from "node:path";
import { fileURLToPath } from "node:url";
function packageRoot() {
  let dir = path2.dirname(fileURLToPath(import.meta.url));
  for (; ; ) {
    if (fs2.existsSync(path2.join(dir, "package.json"))) return dir;
    const up = path2.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}
function contentDir(env = process.env) {
  if (env.SUPERBRAIN_CONTENT) return fs2.existsSync(env.SUPERBRAIN_CONTENT) ? env.SUPERBRAIN_CONTENT : null;
  const root = packageRoot();
  if (!root) return null;
  const c = path2.join(root, "content");
  return fs2.existsSync(c) ? c : null;
}

// src/core/frontmatter.ts
var import_yaml = __toESM(require_dist(), 1);
function split(text) {
  const eol = text.startsWith("---\r\n") ? "\r\n" : text.startsWith("---\n") ? "\n" : null;
  if (!eol) return null;
  let pos = 3 + eol.length;
  const start = pos;
  while (pos <= text.length) {
    let end = text.indexOf("\n", pos);
    if (end === -1) end = text.length;
    const line = text.slice(pos, end).replace(/\r$/, "");
    if (line.trimEnd() === "---") {
      const fmEnd = Math.max(start, pos - eol.length);
      return {
        frontMatter: pos === start ? "" : text.slice(start, fmEnd),
        body: text.slice(Math.min(end + 1, text.length)),
        eol
      };
    }
    if (end >= text.length) break;
    pos = end + 1;
  }
  return null;
}
function parseNote(text) {
  const s = split(text);
  if (!s) return { hasFrontMatter: false, data: {}, keys: [], frontMatter: "", body: text, eol: "\n" };
  const base = { hasFrontMatter: true, frontMatter: s.frontMatter, body: s.body, eol: s.eol };
  try {
    const doc = import_yaml.default.parseDocument(s.frontMatter);
    if (doc.errors.length > 0) return { ...base, data: {}, keys: [], error: doc.errors[0].message };
    const value = doc.toJS();
    if (value === null || value === void 0) return { ...base, data: {}, keys: [] };
    if (typeof value !== "object" || Array.isArray(value)) {
      return { ...base, data: {}, keys: [], error: "front matter is not a mapping" };
    }
    const data = value;
    return { ...base, data, keys: Object.keys(data) };
  } catch (e) {
    return { ...base, data: {}, keys: [], error: e.message };
  }
}
function setField(text, key, value, opts = {}) {
  const s = split(text);
  if (!s) throw new Error("note has no front matter");
  const doc = import_yaml.default.parseDocument(s.frontMatter);
  if (doc.errors.length > 0) throw new Error(`front matter is malformed: ${doc.errors[0].message}`);
  if (doc.contents === null) doc.contents = doc.createNode({});
  if (doc.has(key)) {
    doc.set(key, value);
  } else if (opts.first) {
    const map = doc.contents;
    map.items.unshift(doc.createPair(key, value));
  } else {
    doc.set(key, value);
  }
  const rendered = doc.toString({ lineWidth: 0, flowCollectionPadding: false }).replace(/\n$/, "");
  const fm = s.eol === "\r\n" ? rendered.replace(/\n/g, "\r\n") : rendered;
  const bodyStart = text.length - s.body.length;
  const closing = text.slice(text.lastIndexOf("---", bodyStart - 1), bodyStart);
  return `---${s.eol}${fm}${s.eol}${closing}${s.body}`;
}
function stringifyNote(fields, body) {
  const doc = new import_yaml.default.Document(fields);
  import_yaml.default.visit(doc, {
    Seq(_, node) {
      node.flow = true;
    }
  });
  const fm = doc.toString({ lineWidth: 0, flowCollectionPadding: false }).replace(/\n$/, "");
  return `---
${fm}
---
${body}`;
}

// src/core/manifest.ts
import fs3 from "node:fs";
function readManifest(p) {
  try {
    const raw = JSON.parse(fs3.readFileSync(p.installed, "utf8"));
    return { version: 1, entries: Array.isArray(raw.entries) ? raw.entries : [] };
  } catch {
    return { version: 1, entries: [] };
  }
}
function writeManifest(p, m) {
  atomicWrite(p.installed, `${JSON.stringify(m, null, 2)}
`);
}
function recordEntry(p, entry) {
  const m = readManifest(p);
  const same = (e) => e.harness === entry.harness && e.kind === entry.kind && e.path === entry.path;
  const prior = m.entries.find(same);
  const merged = prior && prior.kind === "block" && entry.kind === "block" ? { ...entry, createdFile: prior.createdFile || entry.createdFile } : entry;
  const at = m.entries.findIndex(same);
  if (at === -1) m.entries.push(merged);
  else m.entries[at] = merged;
  writeManifest(p, m);
}

// src/adapters/shared.ts
var BLOCK_START = "<!-- superbrain:start -->";
var BLOCK_END = "<!-- superbrain:end -->";
var SHARED_SKILLS = path3.join(".agents", "skills");
function locateBlock(text) {
  const start = text.indexOf(BLOCK_START);
  const end = text.indexOf(BLOCK_END);
  if (start === -1 && end === -1) return null;
  if (start === -1 || end === -1 || end < start || text.indexOf(BLOCK_START, start + 1) !== -1 || text.indexOf(BLOCK_END, end + 1) !== -1) {
    throw new Error(`the superbrain markers in this file are unbalanced; fix or remove them by hand (${BLOCK_START} ... ${BLOCK_END})`);
  }
  return { start, end: end + BLOCK_END.length };
}
function insertBlock(existing, text) {
  const block = `${BLOCK_START}
${text.replace(/\n+$/, "")}
${BLOCK_END}`;
  const at = locateBlock(existing);
  if (at) return existing.slice(0, at.start) + block + existing.slice(at.end);
  if (existing === "") return `${block}
`;
  if (existing.endsWith("\n")) return `${existing}
${block}
`;
  return `${existing}

${block}`;
}
function removeBlock(existing) {
  const at = locateBlock(existing);
  if (!at) return existing;
  let before = existing.slice(0, at.start);
  const raw = existing.slice(at.end);
  if (raw === "" && before.endsWith("\n\n")) return before.slice(0, -2);
  let after = raw.replace(/^\n/, "");
  if (before.endsWith("\n\n") && (after === "" || after.startsWith("\n"))) before = before.slice(0, -1);
  return before + after;
}
function sameFile(entry, harness, kind, file) {
  return entry.harness === harness && entry.kind === kind && entry.path === file;
}
function recordFolders(ctx, harness, file) {
  const known = new Set(readManifest(ctx.paths).entries.filter((e) => e.kind === "dir").map((e) => e.path));
  const fresh = [];
  for (let d = path3.dirname(file); ; d = path3.dirname(d)) {
    if (fs4.existsSync(d) && !known.has(d)) break;
    fresh.push(d);
    if (path3.dirname(d) === d) break;
  }
  for (const d of fresh.reverse()) recordEntry(ctx.paths, { harness, kind: "dir", path: d, scope: ctx.scope });
}
var BACKUPS = "backups";
var sha = (data) => crypto2.createHash("sha256").update(data).digest("hex");
function readBytes(file) {
  try {
    return fs4.readFileSync(file);
  } catch {
    return null;
  }
}
function rewrite(file, content) {
  let target = file;
  let mode;
  try {
    target = fs4.realpathSync(file);
    mode = fs4.statSync(target).mode & 511;
  } catch {
  }
  atomicWrite(target, content, mode);
  if (mode !== void 0) fs4.chmodSync(target, mode);
}
function keptPaths(ctx, file) {
  const id = sha(path3.resolve(file)).slice(0, 24);
  const dir = path3.join(ctx.paths.home, BACKUPS);
  return { record: path3.join(dir, `${id}.json`), original: path3.join(dir, `${id}.orig`) };
}
function readKept(record) {
  try {
    const raw = JSON.parse(fs4.readFileSync(record, "utf8"));
    if (typeof raw.existed !== "boolean") return null;
    return { path: String(raw.path), existed: raw.existed, original: raw.original ?? null, written: raw.written ?? null };
  } catch {
    return null;
  }
}
function isBackup(ctx, file) {
  return file.startsWith(path3.join(ctx.paths.home, BACKUPS) + path3.sep);
}
function nextKept(file, prior, before, after) {
  const written = sha(after);
  if (!prior) return { path: file, existed: before !== null, original: before ? sha(before) : null, written };
  const asLeft = before === null ? !prior.existed : sha(before) === prior.written;
  return { ...prior, written: asLeft ? written : null };
}
var keptText = (kept) => `${JSON.stringify(kept, null, 2)}
`;
function keepOriginal(ctx, harness, file, before, after) {
  const k = keptPaths(ctx, file);
  const prior = readKept(k.record);
  const next = nextKept(file, prior, before, after);
  if (!prior && before) atomicWrite(k.original, before, 384);
  recordFolders(ctx, harness, k.record);
  atomicWrite(k.record, keptText(next), 384);
  recordEntry(ctx.paths, { harness, kind: "file", path: k.record, scope: ctx.scope });
  if (next.existed) recordEntry(ctx.paths, { harness, kind: "file", path: k.original, scope: ctx.scope });
}
function planKeeps(ctx, blocks, merged) {
  const items = [
    ...blocks.map((b) => ({ path: b.path, after: insertBlock(readBytes(b.path)?.toString("utf8") ?? "", b.text) })),
    ...merged.map((m) => ({ path: m.path, after: m.content }))
  ];
  return items.flatMap(({ path: file, after }) => {
    const k = keptPaths(ctx, file);
    const prior = readKept(k.record);
    const before = readBytes(file);
    const next = nextKept(file, prior, before, after);
    const out = [{ path: k.record, content: keptText(next) }];
    if (next.existed) out.push({ path: k.original, content: (prior?.existed ? readBytes(k.original) : before)?.toString("utf8") ?? "" });
    return out;
  });
}
function giveBack(ctx, file, strip, createdFallback) {
  const current = readBytes(file);
  if (current === null) return "absent";
  const k = keptPaths(ctx, file);
  const kept = readKept(k.record);
  if (kept && kept.written === sha(current)) {
    if (!kept.existed) {
      fs4.rmSync(file);
      return "removed";
    }
    const original2 = readBytes(k.original);
    if (original2 && sha(original2) === kept.original) {
      rewrite(file, original2);
      return "restored";
    }
  }
  const original = kept?.existed ? readBytes(k.original) : null;
  const priorText = original && sha(original) === kept?.original ? original.toString("utf8") : "";
  const { text, empty } = strip(current.toString("utf8"), priorText);
  if (empty && (kept ? !kept.existed : createdFallback)) {
    fs4.rmSync(file);
    return "removed";
  }
  if (text === current.toString("utf8")) return "absent";
  rewrite(file, text);
  ctx.err(`superbrain: ${file} was edited since install and was cleaned in place: only SuperBrain's entries were removed, the rest is as it was.
`);
  return "cleaned";
}
function writeManagedFile(ctx, harness, file, content, opts = {}) {
  if (ctx.dryRun) return;
  if (fs4.existsSync(file) && fs4.readFileSync(file, "utf8") !== content) {
    const managed = readManifest(ctx.paths).entries.some((e) => sameFile(e, harness, "file", file));
    if (!managed && !opts.overwrite) throw new Error(`refusing to overwrite unmanaged file ${file}`);
  }
  recordFolders(ctx, harness, file);
  atomicWrite(file, content);
  recordEntry(ctx.paths, { harness, kind: "file", path: file, scope: ctx.scope });
}
function writeManagedBlock(ctx, harness, file, text) {
  if (ctx.dryRun) return;
  const before = readBytes(file);
  const existed = before !== null;
  const next = insertBlock(existed ? before.toString("utf8") : "", text);
  const createdBySibling = readManifest(ctx.paths).entries.some((e) => e.kind === "block" && e.path === file && e.createdFile);
  keepOriginal(ctx, harness, file, before, next);
  recordFolders(ctx, harness, file);
  rewrite(file, next);
  recordEntry(ctx.paths, { harness, kind: "block", path: file, createdFile: !existed || createdBySibling, scope: ctx.scope });
}
function readJsonObject(file, text) {
  let doc;
  try {
    doc = JSON.parse(text);
  } catch (e) {
    throw new Error(`${file} is not valid JSON (${e.message})`);
  }
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) throw new Error(`${file} is not a JSON object`);
  return {
    doc,
    shape: { indent: /^([ \t]+)"/m.exec(text)?.[1] ?? (text.trim().includes("\n") ? 2 : 0), newline: text.endsWith("\n"), eol: text.includes("\r\n") ? "\r\n" : "\n" }
  };
}
function writeJsonText(doc, shape) {
  const out = `${JSON.stringify(doc, null, shape.indent)}${shape.newline ? "\n" : ""}`;
  return shape.eol === "\n" ? out : out.replace(/\n/g, shape.eol);
}
function mergedJson(file, add, fresh = {}) {
  const text = fs4.existsSync(file) ? fs4.readFileSync(file, "utf8") : null;
  let parsed;
  try {
    parsed = text === null ? { doc: fresh, shape: { indent: 2, newline: true, eol: "\n" } } : readJsonObject(file, text);
  } catch (e) {
    throw new Error(`${e.message}; fix it, then run install again. Nothing was changed`);
  }
  add(parsed.doc);
  return writeJsonText(parsed.doc, parsed.shape);
}
function writeMergedJson(ctx, harness, file, merged) {
  if (ctx.dryRun) return;
  keepOriginal(ctx, harness, file, readBytes(file), merged);
  recordFolders(ctx, harness, file);
  rewrite(file, merged);
}
function originalDoc(text) {
  try {
    const doc = JSON.parse(text);
    return doc && typeof doc === "object" && !Array.isArray(doc) ? doc : {};
  } catch {
    return {};
  }
}
var hasNothing = (doc) => Object.keys(doc).length === 0;
function uninstallJsonFiles(ctx, files, spec) {
  const removed = [];
  const keep = [];
  for (const file of files) {
    try {
      const outcome = giveBack(
        ctx,
        file,
        (text, priorText) => {
          const { doc, shape } = readJsonObject(file, text);
          spec.strip(doc, originalDoc(priorText));
          return { text: writeJsonText(doc, shape), empty: (spec.isEmpty ?? hasNothing)(doc) };
        },
        false
      );
      if (outcome === "removed") removed.push(file);
    } catch (e) {
      const text = readBytes(file)?.toString("utf8") ?? "";
      const left = spec.ours.filter((c) => text.includes(JSON.stringify(c).slice(1, -1)));
      const entries = left.length > 0 ? `still in it: ${left.join(" ; ")}` : "no SuperBrain entry could be read in it";
      ctx.err(`superbrain: ${e.message}, so it was left as it is and the hook scripts it may point at were kept (${entries}). Fix the file or delete those entries, then run uninstall again.
`);
      const k = keptPaths(ctx, file);
      keep.push(...spec.held, k.record, k.original);
      for (const h of keep) ctx.held?.keep.add(h);
      ctx.held?.files.add(file);
    }
  }
  return { removed, keep };
}
function stripCommandGroups(doc, original, isOurs) {
  const hooks = doc.hooks;
  const hadEvents = original.hooks && typeof original.hooks === "object" ? original.hooks : {};
  if (!hooks || typeof hooks !== "object") return;
  let changed = false;
  for (const [event, groups2] of Object.entries(hooks)) {
    if (!Array.isArray(groups2)) continue;
    let touched = false;
    const kept = [];
    for (const g of groups2) {
      if (g && Array.isArray(g.hooks)) {
        const rest = g.hooks.filter((x) => !isOurs(x?.command));
        if (rest.length !== g.hooks.length) {
          touched = true;
          if (rest.length > 0) kept.push({ ...g, hooks: rest });
          continue;
        }
      }
      kept.push(g);
    }
    if (!touched) continue;
    changed = true;
    if (kept.length === 0 && !(event in hadEvents)) delete hooks[event];
    else hooks[event] = kept;
  }
  if (changed && Object.keys(hooks).length === 0 && !("hooks" in original)) delete doc.hooks;
}
function readFileList(sidecar2) {
  try {
    const raw = JSON.parse(fs4.readFileSync(sidecar2, "utf8"));
    return Array.isArray(raw.files) ? raw.files.map(String) : [];
  } catch {
    return [];
  }
}
function fileListText(sidecar2, current) {
  return `${JSON.stringify({ files: [.../* @__PURE__ */ new Set([...readFileList(sidecar2), current])].sort() }, null, 2)}
`;
}
function shellQuote(value) {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}
function nodeCommand(script2) {
  return `node ${shellQuote(script2)}`;
}
function withShim(template, shim) {
  return template.replace("__SHIM__", () => JSON.stringify(shim));
}
var FIT_LINES = `function fitLines(text, cap, measure) {
  const size = measure || ((s) => s.length);
  if (size(text) <= cap) return text;
  const lines = text.split("\\n");
  if (lines.length < 3) return text.slice(0, cap);
  const first = lines[0];
  const rest = lines.slice(1);
  const tail = rest[rest.length - 1].startsWith("weeding due") ? [rest.pop()] : [];
  const pinned = rest.filter((l) => l.includes("closed as ended unclosed"));
  const body = rest.filter((l) => !l.includes("closed as ended unclosed"));
  let used = [first, ...pinned, ...tail].reduce((n, l) => n + size(l) + 1, 120);
  const kept = [];
  for (const line of body) {
    used += size(line) + 1;
    if (used > cap) break;
    kept.push(line);
  }
  const note = "[superbrain: " + (body.length - kept.length) + " digest lines trimmed to fit " + cap + " characters]";
  return [first, ...pinned, ...kept, note, ...tail].join("\\n");
}
`;
function guardedBody(body) {
  return `
try {${body}} catch (e) {
  process.stderr.write("superbrain: the hook failed (" + String(e && e.message).split("\\n")[0] + ").\\n");
}
`;
}
function removeRecorded(ctx, harness, opts = {}) {
  const manifest = readManifest(ctx.paths);
  const keep = new Set(opts.keep ?? []);
  const mine = manifest.entries.filter((e) => harness === void 0 || e.harness === harness);
  const sharedWithOthers = (e) => manifest.entries.some((o) => !mine.includes(o) && o.kind === e.kind && o.path === e.path);
  const removed = [];
  const held = /* @__PURE__ */ new Set();
  const files = mine.filter((x) => x.kind !== "dir");
  for (const e of [...files.filter((x) => !isBackup(ctx, x.path)), ...files.filter((x) => isBackup(ctx, x.path))]) {
    if (keep.has(e.path)) {
      held.add(e);
      continue;
    }
    if (!fs4.existsSync(e.path) || sharedWithOthers(e)) continue;
    if (e.kind === "file") {
      if (!ctx.dryRun) fs4.rmSync(e.path);
      removed.push(e.path);
      continue;
    }
    if (!ctx.dryRun) {
      try {
        giveBack(ctx, e.path, (text) => {
          const left = removeBlock(text);
          return { text: left, empty: left.trim() === "" };
        }, e.createdFile);
      } catch (err) {
        ctx.err(`superbrain: ${err.message}; ${e.path} was left as it is.
`);
        const k = keptPaths(ctx, e.path);
        keep.add(k.record).add(k.original);
        held.add(e);
        continue;
      }
    }
    removed.push(e.path);
  }
  const dirs = mine.filter((x) => x.kind === "dir").sort((a, b) => b.path.length - a.path.length);
  for (const d of dirs) {
    if ([...held].some((h) => h.path.startsWith(d.path + path3.sep))) {
      held.add(d);
      continue;
    }
    if (!fs4.existsSync(d.path)) continue;
    if (!ctx.dryRun) {
      try {
        fs4.rmdirSync(d.path);
      } catch {
        continue;
      }
    }
    removed.push(d.path);
  }
  if (!ctx.dryRun) writeManifest(ctx.paths, { version: 1, entries: manifest.entries.filter((e) => !mine.includes(e) || held.has(e)) });
  return [...new Set(removed)];
}
function requireContent(env) {
  const dir = contentDir(env);
  if (!dir) throw new Error("the packaged content/ folder was not found next to the app");
  return dir;
}
function readContentFile(env, ...parts) {
  const file = path3.join(requireContent(env), ...parts);
  if (!fs4.existsSync(file)) throw new Error(`content file ${parts.join("/")} is missing from the packaged content`);
  return fs4.readFileSync(file, "utf8");
}
function readCharter(env) {
  return readContentFile(env, "librarian", "charter.md");
}
function readInstruction(env, name) {
  return readContentFile(env, "instructions", `${name}.md`);
}
function walkFiles(root, dir = "") {
  const out = [];
  for (const e of fs4.readdirSync(path3.join(root, dir), { withFileTypes: true })) {
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walkFiles(root, rel));
    else if (e.isFile()) out.push(rel);
  }
  return out.sort();
}
function readSkills(env) {
  const root = path3.join(requireContent(env), "skills");
  if (!fs4.existsSync(root)) throw new Error("content/skills is missing from the packaged content");
  const skills = [];
  for (const e of fs4.readdirSync(root, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
    const dir = path3.join(root, e.name);
    if (!e.isDirectory() || !fs4.existsSync(path3.join(dir, "SKILL.md"))) continue;
    const files = walkFiles(dir).map((rel) => ({ rel, content: fs4.readFileSync(path3.join(dir, rel), "utf8") }));
    const skillMd = files.find((f) => f.rel === "SKILL.md");
    const fm = parseNote(skillMd.content).data;
    skills.push({ name: String(fm.name ?? e.name), description: String(fm.description ?? ""), files });
  }
  return skills;
}
function howToCallWithoutSubagents(charterPath) {
  return `Do the job yourself: read the Librarian's charter at \`${charterPath}\`, load the skill named for the job (\`superbrain-capture\` for \`job:capture\`, and so on), and follow it as the Librarian would. While you do, you are the Librarian: you may read and write the store, under the charter's rules. When the job is done, go back to the user's work and keep out of the store again.`;
}
var PLAIN_PATH = /^[A-Za-z0-9_./~-]*$/;
var shellWord = (value) => PLAIN_PATH.test(value) ? value : shellQuote(value);
function fillPlaceholders(text, ctx, values3 = {}) {
  const fill = (input, token, value) => input.replaceAll(token, () => value);
  let out = text;
  if (values3.howToCallLibrarian !== void 0) out = fill(out, "{{HOW_TO_CALL_LIBRARIAN}}", values3.howToCallLibrarian);
  const paths = [["{{STORE_PATH}}", ctx.paths.store]];
  if (values3.charterPath !== void 0) paths.push(["{{CHARTER_PATH}}", values3.charterPath]);
  out = out.replace(/`[^`\n]+`/g, (span) => {
    const inner = span.slice(1, -1);
    const command5 = /\s/.test(inner.trim());
    let filled = fill(inner, "{{SUPERBRAIN_BIN}}", shellWord(ctx.paths.shim));
    for (const [token, value] of paths) filled = fill(filled, token, command5 ? shellWord(value) : value);
    return `\`${filled}\``;
  });
  out = fill(out, "{{SUPERBRAIN_BIN}}", shellWord(ctx.paths.shim));
  for (const [token, value] of paths) out = fill(out, token, value);
  const left = /\{\{[A-Z_]+\}\}/.exec(out);
  if (left) throw new Error(`placeholder ${left[0]} has no value; pass it to fillPlaceholders`);
  return out;
}
function neutralCharterPath(ctx) {
  return path3.join(ctx.paths.home, "librarian", "charter.md");
}
function neutralCharterFile(ctx) {
  const charterPath = neutralCharterPath(ctx);
  return { path: charterPath, content: fillPlaceholders(readCharter(ctx.env), ctx, { charterPath, howToCallLibrarian: howToCallWithoutSubagents(charterPath) }) };
}
function usesSharedFolder(ctx, targetRoot) {
  const base = ctx.scope === "user" ? ctx.userHome : ctx.projectDir;
  return path3.resolve(targetRoot) === path3.resolve(base, SHARED_SKILLS);
}
function skillFilesFor(ctx, targetRoot, values3, only) {
  const shared = usesSharedFolder(ctx, targetRoot);
  const filled = shared ? { ...values3, charterPath: neutralCharterPath(ctx) } : values3;
  const files = shared ? [neutralCharterFile(ctx)] : [];
  for (const skill of readSkills(ctx.env).filter((x) => only === void 0 || x.name === only)) {
    for (const f of skill.files) files.push({ path: path3.join(targetRoot, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, filled) });
  }
  return files;
}
function skillFiles(ctx, targetRoot, values3 = {}) {
  return skillFilesFor(ctx, targetRoot, values3);
}
function installSkillFolder(ctx, harness, skillName, targetRoot, values3 = {}) {
  if (!readSkills(ctx.env).some((s) => s.name === skillName)) throw new Error(`no skill named ${skillName} in the packaged content`);
  const written = [];
  for (const f of skillFilesFor(ctx, targetRoot, values3, skillName)) {
    writeManagedFile(ctx, harness, f.path, f.content);
    if (f.path.startsWith(path3.join(targetRoot, skillName) + path3.sep)) written.push(f.path);
  }
  return written;
}

// src/adapters/claude-code/hooks.ts
var LIBRARIAN_AGENT = "superbrain-librarian";
var FINALISE_SEEN = "claude-code-finalise-seen.json";
var PRELUDE = `import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";

const SHIM = __SHIM__;

function warn(message) {
  process.stderr.write("superbrain: " + message + "\\n");
}

function readInput() {
  try {
    const value = JSON.parse(fs.readFileSync(0, "utf8"));
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

function runShim(args, input) {
  const r = spawnSync(SHIM, args, { encoding: "utf8", input, timeout: 20000 });
  if (r.error) return { failure: r.error.message, r };
  return { failure: null, r };
}

function firstLine(text) {
  return String(text || "").trim().split("\\n")[0];
}

${FIT_LINES}
function reply(event, text) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: fitLines(text, 10000) } }) + "\\n");
}
`;
var SESSION_START = `
const input = readInput() || {};
const args = ["session", "open"];
if (typeof input.session_id === "string" && input.session_id !== "") args.push("--id", input.session_id);
const { failure, r } = runShim(args);
if (failure || r.status !== 0) {
  warn("session open failed (" + (failure || firstLine(r.stderr) || "exit " + r.status) + "); no memory digest was loaded.");
} else if (r.stdout.trim() !== "") {
  reply("SessionStart", r.stdout.trim());
}
`;
var PRE_WRITE = `
const input = readInput();
const target = input && input.tool_input && typeof input.tool_input === "object" ? input.tool_input : null;
if (!target) {
  warn("could not read the hook input; the write was not checked.");
} else if (typeof target.file_path === "string" && target.file_path !== "") {
  const content = typeof target.content === "string" ? target.content : "";
  const { failure, r } = runShim(["gate", "--file", target.file_path], content);
  if (!failure && r.status === 2) {
    process.stderr.write(r.stderr);
    process.exit(2);
  }
  if (failure || r.status !== 0) {
    warn("the write check failed (" + (failure || firstLine(r.stderr) || "exit " + r.status) + "); the write was allowed unchecked.");
  }
}
`;
var SUBAGENT_STOP = `
const SEEN = new URL(${JSON.stringify(FINALISE_SEEN)}, import.meta.url);
const input = readInput() || {};
if (typeof input.agent_type === "string" && input.agent_type !== ${JSON.stringify(LIBRARIAN_AGENT)}) process.exit(0);
const { failure, r } = runShim(["finalise"]);
if (failure) {
  warn("finalise failed (" + failure + "); run it by hand.");
} else if (r.status !== 0) {
  const report = (r.stdout + r.stderr).trim();
  const key = crypto.createHash("sha256").update(String(input.session_id || "") + "\\n" + report).digest("hex");
  let seen = [];
  try {
    seen = JSON.parse(fs.readFileSync(SEEN, "utf8"));
  } catch {}
  if (!Array.isArray(seen)) seen = [];
  if (!seen.includes(key)) {
    try {
      fs.writeFileSync(SEEN, JSON.stringify([...seen, key].slice(-20)));
    } catch {}
    reply("SubagentStop", "superbrain finalise:\\n" + report + "\\nfinalise exited " + r.status + "; act on what it reports.");
  }
}
`;
var BODIES = { "session-start": SESSION_START, "pre-write": PRE_WRITE, "subagent-stop": SUBAGENT_STOP };
function hookScript(event, shim) {
  return `${withShim(PRELUDE, shim)}${guardedBody(BODIES[event])}`;
}

// src/adapters/claude-code/index.ts
var ID = "claude-code";
var LEGACY_PLUGIN = "superbrain@m3talux";
var HOOKS = [
  { event: "session-start", claudeEvent: "SessionStart" },
  { event: "pre-write", claudeEvent: "PreToolUse", matcher: "Write" },
  { event: "subagent-stop", claudeEvent: "SubagentStop", matcher: LIBRARIAN_AGENT }
];
var AGENT_DESCRIPTION = "Keeper of the user's long-term memory store. Use proactively for any memory job: recalling something from before this session, capturing a decision, lesson or to-do, curating, closing a session, or a rollup. Send it the job as job:recall, job:capture, job:curate, job:close or job:rollup, with today's date and the session id.";
var HOW_TO_CALL = `Send the \`${LIBRARIAN_AGENT}\` subagent a brief naming the job and the skill it uses (\`superbrain-capture\` for \`job:capture\`, and so on), and in the background for a capture, a curate or a rollup. Start it by naming it: "Use the ${LIBRARIAN_AGENT} subagent to run job:capture ...".`;
function layout(ctx) {
  const root = path4.join(ctx.scope === "user" ? ctx.userHome : ctx.projectDir, ".claude");
  const hooksDir2 = path4.join(ctx.paths.home, "hooks");
  return {
    root,
    agentFile: path4.join(root, "agents", `${LIBRARIAN_AGENT}.md`),
    skillsDir: path4.join(root, "skills"),
    instructionFile: ctx.scope === "user" ? path4.join(root, "CLAUDE.md") : path4.join(ctx.projectDir, "CLAUDE.md"),
    settingsFile: path4.join(root, "settings.json"),
    hooksDir: hooksDir2,
    script: (event) => path4.join(hooksDir2, `${ID}-${event}.mjs`),
    sidecar: path4.join(hooksDir2, `${ID}-settings.json`)
  };
}
var command = nodeCommand;
function mergedSettingsList(ctx) {
  const l = layout(ctx);
  return fileListText(l.sidecar, l.settingsFile);
}
var hookCommands = (hooksDir2) => HOOKS.map((h) => command(path4.join(hooksDir2, `${ID}-${h.event}.mjs`)));
function addHooks(doc, hooksDir2) {
  const hooks = doc.hooks ??= {};
  for (const h of HOOKS) {
    const groups2 = hooks[h.claudeEvent] ??= [];
    const cmd = command(path4.join(hooksDir2, `${ID}-${h.event}.mjs`));
    if (groups2.some((g) => g.hooks?.some((x) => x.command === cmd))) continue;
    groups2.push({ ...h.matcher ? { matcher: h.matcher } : {}, hooks: [{ type: "command", command: cmd }] });
  }
}
function legacyPluginEnabled(ctx) {
  const root = path4.join(ctx.scope === "user" ? ctx.userHome : ctx.projectDir, ".claude");
  for (const name of ["settings.json", "settings.local.json"]) {
    const file = path4.join(root, name);
    try {
      const raw = JSON.parse(fs5.readFileSync(file, "utf8"));
      if (raw.enabledPlugins?.[LEGACY_PLUGIN] === true) return { enabled: true, file };
    } catch {
      continue;
    }
  }
  return { enabled: false, file: null };
}
function legacyWarning(file) {
  return `${LEGACY_PLUGIN} (SuperBrain 0.x) is enabled in ${file}. Its hooks and the hooks installed here would both run. Disable the old plugin (/plugin, or set "${LEGACY_PLUGIN}": false in enabledPlugins) before relying on SuperBrain 1.0.`;
}
function agentFile(ctx) {
  const l = layout(ctx);
  const header = `---
name: ${LIBRARIAN_AGENT}
description: ${JSON.stringify(AGENT_DESCRIPTION)}
tools: Read, Grep, Glob, Write, Edit, Bash
---

Use the shell only to run \`${ctx.paths.shim}\`, and nothing else.

`;
  return header + fillPlaceholders(readCharter(ctx.env), ctx, { charterPath: l.agentFile });
}
function contract(ctx) {
  return fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, { charterPath: layout(ctx).agentFile, howToCallLibrarian: HOW_TO_CALL });
}
function build(ctx) {
  const l = layout(ctx);
  const values3 = { charterPath: l.agentFile, howToCallLibrarian: HOW_TO_CALL };
  const files = [{ path: l.agentFile, content: agentFile(ctx) }];
  for (const skill of readSkills(ctx.env)) {
    for (const f of skill.files) files.push({ path: path4.join(l.skillsDir, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, values3) });
  }
  for (const h of HOOKS) files.push({ path: l.script(h.event), content: hookScript(h.event, ctx.paths.shim) });
  files.push({ path: l.sidecar, content: mergedSettingsList(ctx) });
  const settings = { path: l.settingsFile, content: mergedJson(l.settingsFile, (doc) => addHooks(doc, l.hooksDir)) };
  return { l, values: values3, files, settings, blocks: [{ path: l.instructionFile, text: contract(ctx) }] };
}
function plan(ctx) {
  const { l, files, settings, blocks } = build(ctx);
  const notes = [`merge session start, pre-write gate and Librarian stop hooks into ${l.settingsFile}`];
  const legacy = legacyPluginEnabled(ctx);
  if (legacy.enabled && legacy.file) notes.push(`WARNING: ${legacyWarning(legacy.file)}`);
  return { files: [...files, settings, ...planKeeps(ctx, blocks, [settings])], blocks, notes };
}
function install(ctx) {
  const { l, values: values3, files, settings, blocks } = build(ctx);
  const legacy = legacyPluginEnabled(ctx);
  if (legacy.enabled && legacy.file && !ctx.dryRun) ctx.err(`superbrain: WARNING: ${legacyWarning(legacy.file)}
`);
  for (const f of files) if (!f.path.startsWith(l.skillsDir + path4.sep)) writeManagedFile(ctx, ID, f.path, f.content);
  for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, l.skillsDir, values3);
  writeManagedBlock(ctx, ID, blocks[0].path, blocks[0].text);
  writeMergedJson(ctx, ID, settings.path, settings.content);
}
function uninstall(ctx) {
  const l = layout(ctx);
  const ours = hookCommands(l.hooksDir);
  const json = ctx.dryRun ? { removed: [], keep: [] } : uninstallJsonFiles(ctx, /* @__PURE__ */ new Set([...readFileList(l.sidecar), l.settingsFile]), {
    strip: (doc, original) => stripCommandGroups(doc, original, (c) => c !== void 0 && ours.includes(c)),
    ours,
    held: [...HOOKS.map((h) => l.script(h.event)), l.sidecar]
  });
  if (!ctx.dryRun) fs5.rmSync(path4.join(l.hooksDir, FINALISE_SEEN), { force: true });
  return [...json.removed, ...removeRecorded(ctx, ID, { keep: json.keep })];
}
var claudeCode = {
  id: ID,
  name: "Claude Code",
  implemented: true,
  detect: (ctx) => fs5.existsSync(path4.join(ctx.userHome, ".claude")) || fs5.existsSync(path4.join(ctx.projectDir, ".claude")),
  plan,
  install,
  uninstall
};

// src/core/catalogue.ts
import fs7 from "node:fs";

// src/core/store.ts
import fs6 from "node:fs";
import path5 from "node:path";
var KIND_FOLDERS = [
  "daily",
  "sessions",
  "decisions",
  "lessons",
  "projects",
  "people",
  "todos",
  "research",
  "weekly",
  "monthly"
];
var FOLDER_KIND = {
  daily: "daily",
  sessions: "session",
  decisions: "decision",
  lessons: "lesson",
  projects: "project",
  people: "person",
  todos: "todo",
  research: "research",
  weekly: "weekly",
  monthly: "monthly"
};
function isKindFolder(name) {
  return KIND_FOLDERS.includes(name);
}
function listNotes(store) {
  const out = [];
  for (const folder of KIND_FOLDERS) {
    const dir = path5.join(store, folder);
    let entries;
    try {
      entries = fs6.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries.sort((a, b) => a.name < b.name ? -1 : 1)) {
      if (!e.isFile() || !e.name.endsWith(".md") || e.name === "README.md" || e.name.startsWith(".")) continue;
      out.push({ rel: `${folder}/${e.name}`, abs: path5.join(dir, e.name) });
    }
  }
  return out;
}

// src/core/catalogue.ts
var CATALOGUE_HEADER = "# Catalogue: id path title | summary | cues | kind | area | status | updated (derived from the notes; rebuilt by `superbrain index`, never edit by hand)";
var oneLine = (v) => {
  const s = Array.isArray(v) ? v.join(",") : v === void 0 || v === null ? "" : String(v);
  return s.replace(/\s+/g, " ").trim();
};
function buildCatalogue(store) {
  const rows = listNotes(store).map((n) => {
    const note = parseNote(fs7.readFileSync(n.abs, "utf8"));
    const heading = /^#\s+(.+?)\s*$/m.exec(note.body);
    const title2 = oneLine(heading?.[1]) || n.rel.replace(/^.*\//, "").replace(/\.md$/, "");
    const d = note.data;
    const cues = Array.isArray(d.cues) ? d.cues.map(oneLine).filter((c) => c !== "") : [];
    const cueSegment = cues.length > 0 ? ` | cues: ${cues.join("; ")}` : "";
    return `${oneLine(d.id) || "-"} ${n.rel} ${title2} | ${oneLine(d.summary)}${cueSegment} | ${oneLine(d.kind)} | ${oneLine(d.area)} | ${oneLine(d.status)} | ${oneLine(d.updated)}`;
  });
  return `${CATALOGUE_HEADER}
${rows.join("\n")}${rows.length > 0 ? "\n" : ""}`;
}
function writeCatalogue(p) {
  const text = buildCatalogue(p.store);
  atomicWrite(p.catalogue, text);
  return text.split("\n").length - 2;
}

// src/core/lint.ts
import fs10 from "node:fs";
import path8 from "node:path";

// src/core/paths.ts
import fs8 from "node:fs";
import os from "node:os";
import path6 from "node:path";
var DEFAULT_AREAS = ["personal", "work"];
function expandTilde(p, userHome) {
  if (p === "~") return userHome;
  if (p.startsWith("~/")) return path6.join(userHome, p.slice(2));
  return p;
}
function readHomeConfig(configFile) {
  try {
    const raw = JSON.parse(fs8.readFileSync(configFile, "utf8"));
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}
function resolvePaths(env = process.env) {
  const userHome = env.SUPERBRAIN_USER_HOME || os.homedir();
  const home = path6.resolve(expandTilde(env.SUPERBRAIN_HOME || path6.join(userHome, ".superbrain"), userHome));
  const config = path6.join(home, "config.json");
  const configured = readHomeConfig(config).store;
  const chosen = env.SUPERBRAIN_STORE || configured || path6.join(home, "brain");
  const store = path6.resolve(home, expandTilde(chosen, userHome));
  const machine = path6.join(store, ".machine");
  const appDir = path6.join(home, "app");
  const binDir = path6.join(home, "bin");
  return {
    userHome,
    home,
    config,
    store,
    machine,
    storeConfig: path6.join(machine, "config", "store.json"),
    catalogue: path6.join(machine, "index.md"),
    appDir,
    appFile: path6.join(appDir, "superbrain.mjs"),
    binDir,
    shim: path6.join(binDir, "superbrain"),
    installed: path6.join(home, "installed.json"),
    installLock: path6.join(home, "install.lock")
  };
}
function readStoreConfig(paths) {
  try {
    const raw = JSON.parse(fs8.readFileSync(paths.storeConfig, "utf8"));
    if (raw.format !== 1 || !Array.isArray(raw.areas)) return null;
    return { format: 1, areas: raw.areas.map(String), owner: raw.owner ?? null };
  } catch {
    return null;
  }
}

// src/core/topics.ts
import fs9 from "node:fs";
import path7 from "node:path";
var TOPIC_TYPES = ["general", "project"];
var TOPIC_STATUSES = ["live", "retired"];
function registerFile(p, area) {
  return path7.join(p.machine, "topics", `${area}.md`);
}
function parseRegister(text) {
  const entries = [];
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    const heading = /^##\s+(\S+)\s*$/.exec(line);
    if (heading) {
      current = { slug: heading[1], fields: {} };
      entries.push(current);
      continue;
    }
    const field2 = /^([a-z_]+):\s*(.*)$/.exec(line);
    if (current && field2) current.fields[field2[1]] = field2[2].trim();
  }
  return entries;
}
function loadRegisters(p, areas) {
  const out = /* @__PURE__ */ new Map();
  for (const area of areas) {
    try {
      out.set(area, parseRegister(fs9.readFileSync(registerFile(p, area), "utf8")));
    } catch {
      continue;
    }
  }
  return out;
}
function aliasesOf(entry) {
  const raw = entry.fields.aliases ?? "";
  if (raw === "" || raw === "none") return [];
  return raw.split(",").map((a) => a.trim()).filter(Boolean);
}
function validateRegister(register) {
  const problems = [];
  const seen = /* @__PURE__ */ new Set();
  for (const e of register) {
    if (seen.has(e.slug)) problems.push(`topic ${e.slug} is listed twice`);
    seen.add(e.slug);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.slug)) problems.push(`topic ${e.slug} must be lower-case words joined by hyphens`);
    const type = e.fields.topic_type;
    if (!TOPIC_TYPES.includes(type ?? "")) problems.push(`topic ${e.slug}: topic_type must be one of ${TOPIC_TYPES.join(", ")}`);
    if (type === "project" && !e.fields.hub) problems.push(`topic ${e.slug}: a project topic needs a hub`);
    const status = e.fields.status ?? "live";
    if (!TOPIC_STATUSES.includes(status)) problems.push(`topic ${e.slug}: status must be one of ${TOPIC_STATUSES.join(", ")}`);
    if (!e.fields.description) problems.push(`topic ${e.slug}: description is missing`);
  }
  return problems;
}

// src/core/schema.ts
var STATUSES = ["active", "superseded", "archived"];
var TODO_STATES = ["open", "done", "dropped"];
var SESSION_OUTCOMES = ["open", "met", "partly met", "not met", "ended unclosed"];
var CONFIDENCES = ["confirmed", "reported", "unresolved"];
var BASE_FIELDS = ["id", "summary", "cues", "kind", "owner", "area", "topics", "topic_reason", "status", "created", "updated", "session"];
var FLOATING = ["superseded_by", "archive_reason"];
var COMMON_EXTRAS = ["linked", "migrated_from", "migrated_path", "migrated_source", "migrated_hash"];
var ALL_STATUSES = STATUSES;
var ACTIVE_ONLY = ["active"];
var REFS = ["refs", "people"];
var KIND_SPECS = {
  daily: { topics: "none", session: false, cues: false, areaList: true, statuses: ACTIVE_ONLY, extras: [] },
  weekly: { topics: "none", session: false, cues: false, areaList: true, statuses: ACTIVE_ONLY, extras: [] },
  monthly: { topics: "none", session: false, cues: false, areaList: true, statuses: ACTIVE_ONLY, extras: [] },
  sessions: { topics: "required", session: true, cues: true, areaList: false, statuses: ACTIVE_ONLY, extras: ["outcome", "part", "refs"] },
  decisions: { topics: "required", session: true, cues: true, areaList: false, statuses: ALL_STATUSES, extras: ["signed", "supersedes", ...REFS] },
  lessons: { topics: "required", session: true, cues: true, areaList: false, statuses: ALL_STATUSES, extras: ["supersedes", ...REFS] },
  projects: { topics: "required", session: true, cues: true, areaList: false, statuses: ACTIVE_ONLY, extras: ["project_dir", "aliases"] },
  people: { topics: "optional", session: true, cues: true, areaList: false, statuses: ACTIVE_ONLY, extras: ["aliases", "emails", "phones", "country"] },
  todos: { topics: "required", session: true, cues: true, areaList: false, statuses: ACTIVE_ONLY, extras: ["raised", "state", "due", "part", "refs"] },
  research: { topics: "required", session: true, cues: true, areaList: false, statuses: ALL_STATUSES, extras: ["confidence", ...REFS] }
};
var MAX_SUMMARY = 200;
var MAX_CUES = 5;
var MAX_CUE = 80;
var MAX_NAME = 60;
var FLAG_LINES = 500;
var MAX_BYTES = 100 * 1024;
var ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;
var SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
var capitalise = (area) => area.charAt(0).toUpperCase() + area.slice(1);
function checkName(folder, name, err) {
  if (folder === "daily") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(name)) err(`name "${name}" must be <YYYY-MM-DD> in daily/`);
    return;
  }
  if (folder === "weekly") {
    if (!/^\d{4}-W\d{2}$/.test(name)) err(`name "${name}" must be <YYYY>-W<nn> in weekly/`);
    return;
  }
  if (folder === "monthly") {
    if (!/^\d{4}-\d{2}$/.test(name)) err(`name "${name}" must be <YYYY>-<MM> in monthly/`);
    return;
  }
  if (name.length > MAX_NAME) err(`name is ${name.length} characters; at most ${MAX_NAME}`);
  if (!SLUG.test(name)) err(`name "${name}" must be lower-case words joined by hyphens`);
  else if (/\d{4}-\d{2}-\d{2}/.test(name) || /^m-\d+(-|$)/.test(name)) err(`name "${name}" must not carry a date or an id`);
}
var words = (s) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
function checkCues(value, title2, err) {
  if (!Array.isArray(value) || value.some((c) => typeof c !== "string")) {
    err("cues must be a list of short phrases, for example [flaky network, how long to wait]");
    return;
  }
  if (value.length > MAX_CUES) err(`cues holds ${value.length} phrases; at most ${MAX_CUES}`);
  const titleWords = new Set(words(title2));
  const seen = /* @__PURE__ */ new Set();
  for (const cue of value) {
    const own = words(cue);
    if (own.length === 0) err("a cue is empty");
    else if (cue.length > MAX_CUE) err(`cue "${cue}" is ${cue.length} characters; at most ${MAX_CUE}`);
    else if (own.every((w) => titleWords.has(w))) err(`cue "${cue}" only repeats words of the title; give words a searcher would use that the title lacks`);
    const key = own.join(" ");
    if (key !== "" && seen.has(key)) err(`cue "${cue}" is given twice`);
    seen.add(key);
  }
}
function sectionHeadings(body) {
  const out = [];
  let fenced = false;
  for (const line of body.split("\n")) {
    if (/^```/.test(line)) fenced = !fenced;
    else if (!fenced) {
      const m = /^##\s+(.+?)\s*$/.exec(line);
      if (m) out.push(m[1]);
    }
  }
  return out;
}
var FACTS_SECTION = "Facts";
var FACT_LINE = /^- \d{4}(?:-\d{2}(?:-\d{2})?)?(?: \("[^"]+"\))?(?:, [^:]+)?: \S/;
var EMPTY_SECTION = /^(None in the conversation\.|Not recorded: .+)$/;
function checkFacts(body, err) {
  let inFacts = false;
  let fenced = false;
  for (const line of body.split("\n")) {
    if (/^```/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^##\s+(.+?)\s*$/.exec(line);
    if (heading) inFacts = heading[1] === FACTS_SECTION;
    else if (inFacts && line.trim() !== "" && !FACT_LINE.test(line) && !EMPTY_SECTION.test(line)) {
      err(`a line in ${FACTS_SECTION} must read "- <date>: <the fact>", with the words as said and who stated it where they apply (see sessions/README.md): ${line}`);
    }
  }
}
function validateNote(input) {
  const issues = [];
  const err = (message) => issues.push({ level: "error", message });
  const warn = (message) => issues.push({ level: "warning", message });
  const parts = input.rel.split("/");
  const folder = parts[0];
  if (!isKindFolder(folder)) {
    err(`"${folder}" is not one of the store's kind folders`);
    return issues;
  }
  const spec = KIND_SPECS[folder];
  if (parts.length > 2) err("notes sit directly in their kind folder; a sub-folder is not allowed");
  checkName(folder, parts[parts.length - 1].replace(/\.md$/, ""), err);
  const bytes = Buffer.byteLength(input.text, "utf8");
  if (bytes > MAX_BYTES) err(`note is ${bytes} bytes; refused past 100 KB`);
  if (input.text.split("\n").length > FLAG_LINES) warn(`note is past ${FLAG_LINES} lines; consider splitting it`);
  const note = parseNote(input.text);
  if (!note.hasFrontMatter) {
    err("front matter is missing");
    return issues;
  }
  if (note.error) {
    err(`front matter is malformed: ${note.error}`);
    return issues;
  }
  const d = note.data;
  const kind = FOLDER_KIND[folder];
  const str2 = (k) => d[k] === void 0 || d[k] === null ? "" : String(d[k]);
  const present = (k) => str2(k) !== "";
  const required = ["summary", "kind", "area", "status", "created", "updated"];
  if (input.requireId) required.unshift("id");
  if (spec.session) required.push("session");
  for (const k of required) if (!present(k)) err(`missing field "${k}"`);
  if (present("id") && !/^m-\d+$/.test(str2("id"))) err(`id "${str2("id")}" must be m-<number>`);
  if (present("summary")) {
    const s = str2("summary");
    if (s.includes("\n")) err("summary must be one line");
    else if (s.length > MAX_SUMMARY) err(`summary is ${s.length} characters; at most ${MAX_SUMMARY}`);
  }
  if (d.cues !== void 0) {
    if (!spec.cues) err(`a ${kind} note carries no cues`);
    else checkCues(d.cues, /^#\s+(.+?)\s*$/m.exec(note.body)?.[1] ?? "", err);
  }
  if (present("kind") && str2("kind") !== kind) err(`kind must be "${kind}" in ${folder}/, found "${str2("kind")}"`);
  let areaList = [];
  if (present("area")) {
    if (spec.areaList) {
      if (!Array.isArray(d.area)) err(`area must be a list in ${folder}/, for example [personal, work]`);
      else areaList = d.area.map(String);
    } else if (Array.isArray(d.area)) err(`area must be a single area in ${folder}/, not a list`);
    else areaList = [str2("area")];
    if (input.areas) {
      for (const a of areaList) if (!input.areas.includes(a)) err(`unknown area "${a}"; configured areas are ${input.areas.join(", ")}`);
      const idx = areaList.map((a) => input.areas.indexOf(a)).filter((i) => i >= 0);
      if (spec.areaList && idx.some((v, i) => i > 0 && v < idx[i - 1])) err(`areas must follow the configured order: ${input.areas.join(", ")}`);
    }
  }
  const topics = Array.isArray(d.topics) ? d.topics.map(String) : [];
  if (d.topics !== void 0 && !Array.isArray(d.topics)) err("topics must be a list");
  if (spec.topics === "none") {
    if (d.topics !== void 0) err(`a ${kind} note carries no topics`);
  } else {
    const topicsDue = spec.topics === "required" && !(folder === "sessions" && ["open", "ended unclosed"].includes(str2("outcome")));
    if (topicsDue && topics.length === 0) err('missing field "topics"');
    if ((folder === "todos" || folder === "projects") && topics.length > 1) err(`${kind} notes take exactly one topic`);
    if (topics.length > 0 && !present("topic_reason")) warn("topics are set without a topic_reason");
    const register = areaList.length === 1 ? input.registers?.get(areaList[0]) : void 0;
    if (register) {
      for (const t of topics) {
        const entry = register.find((e) => e.slug === t);
        if (entry) {
          if ((entry.fields.status ?? "live") === "retired") warn(`topic "${t}" is retired and takes no new notes`);
          continue;
        }
        const aliased = register.find((e) => aliasesOf(e).includes(t));
        if (aliased) err(`topic "${t}" is an alias; write its slug "${aliased.slug}"`);
        else err(`topic "${t}" is not in the ${areaList[0]} register; add it there first`);
      }
    }
  }
  if (spec.session === false && d.session !== void 0) err(`a ${kind} note carries no session`);
  if (present("status")) {
    const status = str2("status");
    if (!STATUSES.includes(status)) err(`status "${status}" must be one of ${STATUSES.join(", ")}`);
    else if (!spec.statuses.includes(status)) err(`a ${kind} note is always active, not ${status}`);
    if (status === "superseded" && !present("superseded_by")) err('status "superseded" needs superseded_by');
    if (status === "archived" && !present("archive_reason")) err('status "archived" needs archive_reason');
  }
  for (const k of ["created", "updated"]) if (present(k) && !ISO_DATE.test(str2(k))) err(`${k} "${str2(k)}" must be an ISO date`);
  if (ISO_DATE.test(str2("created")) && ISO_DATE.test(str2("updated")) && str2("created") > str2("updated")) err("created is later than updated");
  if (present("state") && !TODO_STATES.includes(str2("state"))) err(`state "${str2("state")}" must be one of ${TODO_STATES.join(", ")}`);
  if (present("outcome") && !SESSION_OUTCOMES.includes(str2("outcome"))) err(`outcome "${str2("outcome")}" must be one of ${SESSION_OUTCOMES.join(", ")}`);
  if (present("confidence") && !CONFIDENCES.includes(str2("confidence"))) err(`confidence "${str2("confidence")}" must be one of ${CONFIDENCES.join(", ")}`);
  if (folder === "sessions") checkFacts(note.body, err);
  if (spec.areaList && Array.isArray(d.area) && input.areas) {
    const expected = areaList.map(capitalise);
    const found = sectionHeadings(note.body);
    if (JSON.stringify(found) !== JSON.stringify(expected)) {
      err(`section headings must be the area names in order (${expected.map((h) => `## ${h}`).join(", ")}), found ${found.length > 0 ? found.map((h) => `## ${h}`).join(", ") : "none"}`);
    }
  }
  const base = BASE_FIELDS;
  const order = note.keys.filter((k) => base.includes(k)).map((k) => base.indexOf(k));
  if (order.some((v, i) => i > 0 && v < order[i - 1])) err(`base fields are out of order; expected ${base.join(", ")}`);
  const lastBase = Math.max(...note.keys.map((k, i) => base.includes(k) ? i : -1));
  if (note.keys.some((k, i) => !base.includes(k) && !FLOATING.includes(k) && i < lastBase)) err("per-kind fields come after the base fields");
  const allowed = /* @__PURE__ */ new Set([...spec.extras, ...COMMON_EXTRAS, ...spec.statuses.length > 1 ? FLOATING : []]);
  for (const k of note.keys) if (!base.includes(k) && !allowed.has(k)) warn(`unknown field "${k}" for kind ${kind}`);
  return issues;
}

// src/core/lint.ts
function walk(dir, out) {
  for (const e of fs10.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const abs = path8.join(dir, e.name);
    if (e.isDirectory()) walk(abs, out);
    else if (e.isFile() && e.name.endsWith(".md") && e.name !== "README.md") out.push(abs);
  }
}
function resolveTargets(p, args, cwd) {
  if (args.length === 0) return { files: listNotes(p.store), problems: [] };
  const files = [];
  const problems = [];
  for (const arg of args) {
    const abs = path8.resolve(cwd, arg);
    const rel = path8.relative(p.store, abs).split(path8.sep).join("/");
    if (rel === ".machine" || rel.startsWith(".machine/")) continue;
    if (rel.startsWith("..") || path8.isAbsolute(rel)) {
      problems.push({ rel: arg, issues: [{ level: "error", message: "path is outside the store" }] });
      continue;
    }
    let stat;
    try {
      stat = fs10.statSync(abs);
    } catch {
      problems.push({ rel: arg, issues: [{ level: "error", message: "path does not exist" }] });
      continue;
    }
    if (stat.isDirectory()) {
      const found = [];
      walk(abs, found);
      for (const f of found) {
        const r = path8.relative(p.store, f).split(path8.sep).join("/");
        if (isKindFolder(r.split("/")[0])) files.push({ rel: r, abs: f });
      }
    } else {
      files.push({ rel, abs });
    }
  }
  return { files, problems };
}
function lintFiles(p, files, opts) {
  const areas = readStoreConfig(p)?.areas;
  const registers = areas ? loadRegisters(p, areas) : void 0;
  const entries = [];
  const seen = /* @__PURE__ */ new Map();
  for (const f of files) {
    const text = fs10.readFileSync(f.abs, "utf8");
    const issues = validateNote({ rel: f.rel, text, areas, registers, requireId: false });
    const id = parseNote(text).data.id;
    if (opts.checkDuplicates && id !== void 0) {
      const key = String(id);
      const first = seen.get(key);
      if (first) issues.push({ level: "error", message: `duplicate id ${key}, also used by ${first}` });
      else seen.set(key, f.rel);
    }
    entries.push({ rel: f.rel, issues });
  }
  return summarise(entries, files.length);
}
function summarise(entries, notes) {
  let errors = 0;
  let warnings = 0;
  for (const e of entries) {
    for (const i of e.issues) {
      if (i.level === "error") errors++;
      else warnings++;
    }
  }
  return { entries, errors, warnings, notes };
}
function formatReport(r) {
  const lines = [];
  for (const e of r.entries) for (const i of e.issues) lines.push(`${e.rel}: ${i.level}: ${i.message}`);
  lines.push(`${r.errors} errors, ${r.warnings} warnings in ${r.notes} notes`);
  return `${lines.join("\n")}
`;
}
function lintRegisters(p) {
  const entries = [];
  for (const area of readStoreConfig(p)?.areas ?? []) {
    let text;
    try {
      text = fs10.readFileSync(registerFile(p, area), "utf8");
    } catch {
      continue;
    }
    const issues = validateRegister(parseRegister(text)).map((message) => ({ level: "error", message }));
    if (issues.length > 0) entries.push({ rel: `.machine/topics/${area}.md`, issues });
  }
  return entries;
}
function lintStore(p) {
  const notes = lintFiles(p, listNotes(p.store), { checkDuplicates: true });
  return summarise([...lintRegisters(p), ...notes.entries], notes.notes);
}

// src/core/node-support.ts
var NODE_FLOOR = "22.12.0";
var NODE_END_OF_LIFE = { lines: [18, 19, 20, 21, 23, 25], checked: "2026-12-15" };
function checkNode(version2) {
  const parts = version2.split(".").map(Number);
  const floor = NODE_FLOOR.split(".").map(Number);
  const below = parts[0] < floor[0] || parts[0] === floor[0] && (parts[1] < floor[1] || parts[1] === floor[1] && parts[2] < floor[2]);
  return { ok: !below, endOfLife: NODE_END_OF_LIFE.lines.includes(parts[0]) };
}

// package.json
var package_default = {
  name: "@m3talux/superbrain",
  version: "1.0.0-alpha.0",
  description: "A plain-Markdown memory store and a Librarian agent, installable into any coding-agent harness.",
  keywords: [
    "memory",
    "markdown",
    "coding-agent",
    "librarian",
    "claude-code",
    "codex",
    "opencode",
    "agent-skills",
    "cli"
  ],
  homepage: "https://github.com/m3talux/superbrain#readme",
  bugs: {
    url: "https://github.com/m3talux/superbrain/issues"
  },
  repository: {
    type: "git",
    url: "git+https://github.com/m3talux/superbrain.git"
  },
  type: "module",
  license: "MIT",
  bin: {
    superbrain: "dist/superbrain.mjs"
  },
  files: [
    "dist",
    "content",
    "CHANGELOG.md"
  ],
  scripts: {
    build: "node scripts/build.mjs",
    test: "vitest run",
    typecheck: "tsc -p tsconfig.json --noEmit",
    "release:check": "npm run build && git diff --exit-code dist"
  },
  devDependencies: {
    "@types/node": "^22.0.0",
    esbuild: "^0.28.2",
    typescript: "^5.6.0",
    vitest: "^5.1.2",
    yaml: "^2.9.1"
  },
  publishConfig: {
    access: "public",
    tag: "alpha"
  },
  engines: {
    node: ">=22.12"
  }
};

// src/core/version.ts
var VERSION = package_default.version;

// src/commands/doctor.ts
var START = "<!-- superbrain:start -->";
var doctor = {
  name: "doctor",
  summary: "check the store and what is installed",
  usage: "superbrain doctor",
  options: {},
  run(ctx) {
    const p = ctx.paths;
    let failed = false;
    const ok = (m) => ctx.out(`ok    ${m}
`);
    const warn = (m) => ctx.out(`warn  ${m}
`);
    const fail = (m) => {
      failed = true;
      ctx.out(`fail  ${m}
`);
    };
    ok(`superbrain ${VERSION}, node ${process.versions.node}`);
    const node = checkNode(process.versions.node);
    if (!node.ok) fail(`node ${NODE_FLOOR} or later is required`);
    else if (node.endOfLife) warn(`node ${process.versions.node} is on a line that no longer gets security fixes (checked ${NODE_END_OF_LIFE.checked}); move to a supported line`);
    const cfg = readStoreConfig(p);
    if (!fs11.existsSync(p.store)) fail(`store: nothing at ${p.store}; run \`superbrain init\``);
    else if (!cfg) fail(`store: ${p.store} has no format 1 config at .machine/config/store.json`);
    else {
      ok(`store: ${p.store} (areas: ${cfg.areas.join(", ")})`);
      const missing = KIND_FOLDERS.filter((k) => !fs11.existsSync(path9.join(p.store, k)));
      if (missing.length > 0) fail(`store: missing folders ${missing.join(", ")}`);
      const report = lintStore(p);
      if (report.errors > 0) fail(`lint: ${report.errors} errors in ${report.notes} notes; run \`superbrain lint\``);
      else ok(`lint: ${report.notes} notes, ${report.warnings} warnings`);
      let stale = true;
      try {
        stale = fs11.readFileSync(p.catalogue, "utf8") !== buildCatalogue(p.store);
      } catch {
        stale = true;
      }
      if (stale) warn("catalogue: missing or out of date; run `superbrain index`");
      else ok("catalogue: up to date");
      ok(fs11.existsSync(path9.join(p.store, ".git")) ? "git: the store is a repository" : "git: the store is not a repository");
    }
    const { entries } = readManifest(p);
    if (entries.length === 0) ok("installed: nothing recorded");
    const groups2 = /* @__PURE__ */ new Map();
    for (const e of entries) {
      if (!fs11.existsSync(e.path)) {
        fail(`installed (${e.harness}): ${e.path} is missing`);
      } else if (e.kind === "block" && !fs11.readFileSync(e.path, "utf8").includes(START)) {
        fail(`installed (${e.harness}): the marked block is gone from ${e.path}`);
      }
      if (e.kind === "dir") continue;
      const key = e.scope ? `${e.harness} (${e.scope})` : e.harness;
      const g = groups2.get(key) ?? { files: 0, blocks: 0 };
      if (e.kind === "file") g.files += 1;
      else g.blocks += 1;
      groups2.set(key, g);
    }
    for (const [key, g] of groups2) ok(`installed ${key}: ${g.files} files${g.blocks > 0 ? `, ${g.blocks} marked block${g.blocks > 1 ? "s" : ""}` : ""}`);
    for (const scope of ["user", "project"]) {
      const legacy = legacyPluginEnabled({ scope, userHome: p.userHome, projectDir: ctx.cwd });
      if (legacy.enabled) warn(`${LEGACY_PLUGIN} (SuperBrain 0.x) is enabled in ${legacy.file} (${scope} scope) beside SuperBrain 1.0, so both sets of hooks would run; disable the old plugin with /plugin`);
    }
    const legacyData = ["vault", "index.db", "sessions", "transcripts"].filter((n) => fs11.existsSync(path9.join(p.home, n)));
    if (legacyData.length > 0) ok(`0.x data found in ${p.home} (${legacyData.join(", ")}); left untouched`);
    return failed ? 1 : 0;
  }
};

// src/session/args.ts
function str(v) {
  const last = Array.isArray(v) ? v[v.length - 1] : v;
  return typeof last === "string" && last !== "" ? last : void 0;
}
function todayUtc() {
  return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
}
async function readStdinIfPiped(ctx) {
  if (ctx.env === process.env && process.stdin.isTTY) return "";
  return ctx.stdin(500);
}
function sessionIdFromJson(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return void 0;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return void 0;
  const obj = raw;
  for (const key of ["session_id", "sessionId", "sessionID"]) {
    const v = obj[key];
    if (typeof v === "string" && v.trim() !== "") return v.trim();
  }
  return void 0;
}

// src/session/digest.ts
import fs12 from "node:fs";
var DIGEST_CAP = 9200;
var LINE_GUARD = 500;
var HANDLES_PER_KIND = 12;
var oneLine2 = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
var guard = (text) => text.length > LINE_GUARD ? `${text.slice(0, LINE_GUARD - 3)}...` : text;
function sectionOpening(body, area) {
  const lines = body.split("\n");
  const at = lines.findIndex((l) => l.trim() === `## ${capitalise(area)}`);
  if (at < 0) return "";
  for (const line of lines.slice(at + 1)) {
    if (/^#{2,}\s/.test(line)) break;
    if (line.trim() !== "") return oneLine2(line);
  }
  return "";
}
function title(body, rel) {
  const heading = /^#\s+(.+?)\s*$/m.exec(body);
  return oneLine2(heading?.[1]) || rel.replace(/^.*\//, "").replace(/\.md$/, "");
}
function dayLines(p, opts) {
  const cutoff = new Date(Date.parse(`${todayUtc()}T00:00:00Z`) - (opts.days - 1) * 864e5).toISOString().slice(0, 10);
  const days = [];
  for (const n of listNotes(p.store)) {
    const m = /^daily\/(\d{4}-\d{2}-\d{2})\.md$/.exec(n.rel);
    if (!m || m[1] < cutoff) continue;
    const note = parseNote(fs12.readFileSync(n.abs, "utf8"));
    const areas = Array.isArray(note.data.area) ? note.data.area.map(String) : [String(note.data.area ?? "")];
    if (opts.area && !areas.includes(opts.area)) continue;
    const opening = opts.area ? sectionOpening(note.body, opts.area) : "";
    const first = areas[0] ? sectionOpening(note.body, areas[0]) : "";
    const text = opening || oneLine2(note.data.summary) || first;
    if (text) days.push({ date: m[1], text });
  }
  return days.sort((a, b) => a.date < b.date ? 1 : -1).map((d) => `- ${d.date}: ${d.text}`);
}
function handleLines(p, folder, opts) {
  const found = [];
  for (const n of listNotes(p.store)) {
    if (!n.rel.startsWith(`${folder}/`)) continue;
    const note = parseNote(fs12.readFileSync(n.abs, "utf8"));
    if (String(note.data.status ?? "active") !== "active") continue;
    if (opts.area && String(note.data.area) !== opts.area) continue;
    found.push({ when: oneLine2(note.data.updated ?? note.data.created), rel: n.rel, line: `- ${title(note.body, n.rel)} - ${n.rel}` });
  }
  found.sort((a, b) => a.when === b.when ? a.rel < b.rel ? -1 : 1 : a.when < b.when ? 1 : -1);
  return found.slice(0, HANDLES_PER_KIND).map((f) => f.line);
}
function buildDigest(p, opts) {
  const hasMemory = listNotes(p.store).some((n) => !n.rel.startsWith("sessions/"));
  if (!hasMemory) return "SuperBrain: memory is empty, nothing is held yet.";
  const lines = [];
  const add = (heading, items) => {
    if (items.length === 0) return;
    lines.push({ text: heading, header: true }, ...items.map((text) => ({ text, header: false })));
  };
  const scope = opts.area ? `, area ${opts.area}` : "";
  add(`## Last ${opts.days} days${scope}`, dayLines(p, opts));
  add("## Recent lessons (title - path)", handleLines(p, "lessons", opts));
  add("## Recent decisions (title - path)", handleLines(p, "decisions", opts));
  const head = `# SuperBrain memory digest${scope}: pointers to recent notes, not the whole memory`;
  if (lines.length === 0) return `${head}
Nothing recent in the last ${opts.days} days, and no lessons or decisions yet.`;
  const rendered = lines.map((l) => guard(l.text));
  const total = head.length + rendered.reduce((sum, t) => sum + t.length + 1, 0) + 1;
  if (total <= DIGEST_CAP) return [head, ...rendered].join("\n");
  const reserve = "[digest clipped: 99999 more lines not shown]".length + 1;
  let used = head.length + 1;
  let count = 0;
  while (count < lines.length && used + rendered[count].length + 1 + reserve <= DIGEST_CAP) used += rendered[count++].length + 1;
  while (count > 0 && lines[count - 1].header) count--;
  const dropped = lines.slice(count).filter((l) => !l.header).length;
  return [head, ...rendered.slice(0, count), `[digest clipped: ${dropped} more lines not shown]`].join("\n");
}

// src/commands/shared.ts
import fs13 from "node:fs";
function requireStore(ctx) {
  if (readStoreConfig(ctx.paths) && fs13.existsSync(ctx.paths.store)) return 0;
  ctx.err(
    `superbrain: no store at ${ctx.paths.store} (SuperBrain home ${ctx.paths.home}). To create a store there, run \`superbrain init\`. If another store was meant, SUPERBRAIN_HOME or SUPERBRAIN_STORE points at the wrong place.
`
  );
  return 1;
}
function rejectStrayArguments(ctx, command5) {
  const [stray] = ctx.positionals;
  if (stray === void 0) return 0;
  ctx.err(`superbrain ${command5}: unexpected argument "${stray}". To name a harness, use --harness ${stray}.
`);
  return 1;
}

// src/commands/digest.ts
var digest = {
  name: "digest",
  summary: "print the session-start digest",
  usage: "superbrain digest [--area a] [--days 7]",
  options: { area: { type: "string" }, days: { type: "string" } },
  lenient: true,
  run(ctx) {
    const err = requireStore(ctx);
    if (err) return err;
    const raw = str(ctx.values.days) ?? "7";
    const days = Number(raw);
    if (!/^\d+$/.test(raw) || days < 1) {
      ctx.err(`superbrain digest: --days must be a whole number of days, got "${raw}".
`);
      return 1;
    }
    ctx.out(`${buildDigest(ctx.paths, { area: str(ctx.values.area), days })}
`);
    return 0;
  }
};

// src/commands/finalise.ts
import { execFileSync } from "node:child_process";
import fs16 from "node:fs";
import path12 from "node:path";

// src/core/ids.ts
import fs15 from "node:fs";
import path11 from "node:path";

// src/core/lock.ts
import crypto3 from "node:crypto";
import fs14 from "node:fs";
import path10 from "node:path";
var INSTALL_LOCK_WAIT_MS = 12e4;
function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}
function holderIsDead(dir) {
  let pid;
  try {
    pid = Number(fs14.readFileSync(path10.join(dir, "pid"), "utf8").trim());
  } catch {
    return false;
  }
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return false;
  } catch (e) {
    return e.code === "ESRCH";
  }
}
function isStale(dir, staleMs) {
  try {
    return holderIsDead(dir) || Date.now() - fs14.statSync(dir).mtimeMs > staleMs;
  } catch {
    return false;
  }
}
function breakStale(dir, staleMs) {
  const grave = `${dir}.stale-${process.pid}-${crypto3.randomBytes(4).toString("hex")}`;
  try {
    fs14.renameSync(dir, grave);
  } catch {
    return;
  }
  if (isStale(grave, staleMs)) {
    fs14.rmSync(grave, { recursive: true, force: true });
    return;
  }
  try {
    fs14.renameSync(grave, dir);
  } catch {
    fs14.rmSync(grave, { recursive: true, force: true });
  }
}
function acquire(dir, opts) {
  const timeoutMs = opts.timeoutMs ?? 1e4;
  const staleMs = opts.staleMs ?? 6e4;
  fs14.mkdirSync(path10.dirname(dir), { recursive: true });
  const deadline = Date.now() + timeoutMs;
  for (; ; ) {
    try {
      fs14.mkdirSync(dir);
      break;
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      if (isStale(dir, staleMs)) {
        breakStale(dir, staleMs);
        continue;
      }
      if (Date.now() > deadline) throw new Error(`could not take the lock at ${dir} within ${timeoutMs} ms`);
      sleep(5);
    }
  }
  const release = () => fs14.rmSync(dir, { recursive: true, force: true });
  try {
    fs14.writeFileSync(path10.join(dir, "pid"), String(process.pid));
  } catch (e) {
    release();
    throw e;
  }
  return release;
}
function withLock(dir, fn, opts = {}) {
  const release = acquire(dir, opts);
  try {
    return fn();
  } finally {
    release();
  }
}
async function withLockAsync(dir, fn, opts = {}) {
  const release = acquire(dir, opts);
  try {
    return await fn();
  } finally {
    release();
  }
}

// src/core/ids.ts
var markFile = (p) => path11.join(p.machine, "meta", "last-id");
var lockDir = (p) => path11.join(p.machine, "locks", "ids");
function idNumber(value) {
  const m = /^m-(\d+)$/.exec(String(value ?? ""));
  return m ? Number(m[1]) : 0;
}
function highWater(p) {
  let max = 0;
  try {
    max = Number(fs15.readFileSync(markFile(p), "utf8").trim()) || 0;
  } catch {
    max = 0;
  }
  for (const n of listNotes(p.store)) {
    max = Math.max(max, idNumber(parseNote(fs15.readFileSync(n.abs, "utf8")).data.id));
  }
  return max;
}
function mintIds(p, count) {
  return withLock(lockDir(p), () => {
    const start = highWater(p);
    atomicWrite(markFile(p), `${start + count}
`);
    return Array.from({ length: count }, (_, i) => `m-${start + i + 1}`);
  });
}
function assignMissingIds(p) {
  return withLock(lockDir(p), () => {
    let next = highWater(p);
    const assigned = [];
    for (const n of listNotes(p.store)) {
      const text = fs15.readFileSync(n.abs, "utf8");
      const note = parseNote(text);
      if (!note.hasFrontMatter || note.error || note.data.id !== void 0) continue;
      next += 1;
      const id = `m-${next}`;
      atomicWrite(n.abs, setField(text, "id", id, { first: true }));
      assigned.push({ rel: n.rel, id });
    }
    if (assigned.length > 0) atomicWrite(markFile(p), `${next}
`);
    return assigned;
  });
}

// src/commands/finalise.ts
function commit(ctx) {
  const store = ctx.paths.store;
  if (!fs16.existsSync(path12.join(store, ".git"))) return "not a git repository; nothing committed";
  const git = (...args) => execFileSync("git", args, { cwd: store, env: ctx.env, stdio: "pipe" });
  try {
    git("add", "-A");
    try {
      git("diff", "--cached", "--quiet");
      return "nothing to commit";
    } catch {
      git("commit", "-q", "-m", "update memory store");
      return "committed";
    }
  } catch (e) {
    const detail = String(e.stderr ?? e.message).trim().split("\n")[0];
    return `WARNING: could not commit (${detail})`;
  }
}
var finalise = {
  name: "finalise",
  summary: "finish a Librarian job: mint ids, lint, rebuild the catalogue, commit",
  usage: "superbrain finalise",
  options: {},
  run(ctx) {
    const err = requireStore(ctx);
    if (err) return err;
    const minted = assignMissingIds(ctx.paths);
    for (const m of minted) ctx.out(`minted ${m.id} for ${m.rel}
`);
    const report = lintStore(ctx.paths);
    ctx.out(formatReport(report));
    ctx.out(`catalogue rebuilt: ${writeCatalogue(ctx.paths)} notes
`);
    ctx.out(`${commit(ctx)}
`);
    return report.errors > 0 ? 1 : 0;
  }
};

// src/commands/gate.ts
import fs17 from "node:fs";
import path13 from "node:path";
var REFUSED = 2;
var gate = {
  name: "gate",
  summary: "check a proposed write before it lands",
  usage: "superbrain gate --file <path>   (proposed content on stdin)",
  options: { file: { type: "string" } },
  async run(ctx) {
    try {
      const file = ctx.values.file;
      if (typeof file !== "string" || file === "") throw new Error("--file <path> was not given");
      const content = await ctx.stdin();
      const abs = path13.resolve(ctx.cwd, file);
      const rel = path13.relative(ctx.paths.store, abs).split(path13.sep).join("/");
      if (rel.startsWith("..") || path13.isAbsolute(rel)) return 0;
      const parts = rel.split("/");
      const name = parts[parts.length - 1];
      if (!isKindFolder(parts[0]) || !name.endsWith(".md") || name === "README.md") return 0;
      let exists = true;
      try {
        fs17.lstatSync(abs);
      } catch (e) {
        if (e.code !== "ENOENT") throw e;
        exists = false;
      }
      if (exists) {
        ctx.err(`superbrain gate: refused. ${rel} is an existing note; edit it in place instead of writing the whole file again.
`);
        return REFUSED;
      }
      const areas = readStoreConfig(ctx.paths)?.areas;
      const issues = validateNote({ rel, text: content, areas, registers: areas ? loadRegisters(ctx.paths, areas) : void 0, requireId: false });
      const errors = issues.filter((i) => i.level === "error");
      if (errors.length > 0) {
        ctx.err(`superbrain gate: refused. ${rel} is not a well-formed note:
${errors.map((e) => `  - ${e.message}`).join("\n")}
`);
        return REFUSED;
      }
      return 0;
    } catch (e) {
      ctx.err(`superbrain gate: WARNING: the check failed (${e.message}). Allowing the write; the store is not protected until this is fixed.
`);
      return 0;
    }
  }
};

// src/commands/indexCommand.ts
var indexCommand = {
  name: "index",
  summary: "rebuild the catalogue",
  usage: "superbrain index",
  options: {},
  run(ctx) {
    const err = requireStore(ctx);
    if (err) return err;
    ctx.out(`catalogue rebuilt: ${writeCatalogue(ctx.paths)} notes
`);
    return 0;
  }
};

// src/commands/init.ts
import { execFileSync as execFileSync2 } from "node:child_process";
import fs18 from "node:fs";
import path14 from "node:path";
var GITIGNORE = [".machine/index.md", ".machine/weeding.md", ".machine/locks/", ""].join("\n");
function writeIfAbsent(file, content) {
  fs18.mkdirSync(path14.dirname(file), { recursive: true });
  try {
    fs18.writeFileSync(file, content, { flag: "wx" });
    return true;
  } catch (e) {
    if (e.code === "EEXIST") return false;
    throw e;
  }
}
function readmeFor(content, folder) {
  if (content) {
    const file = path14.join(content, "store", folder, "README.md");
    if (fs18.existsSync(file)) return fs18.readFileSync(file, "utf8");
  }
  return `# ${folder}: notes of this kind live here; the full schema ships with the packaged content.
`;
}
var init = {
  name: "init",
  summary: "create the store",
  usage: "superbrain init [--store <path>] [--areas a,b]",
  options: { store: { type: "string" }, areas: { type: "string" } },
  run(ctx) {
    const areas = typeof ctx.values.areas === "string" ? ctx.values.areas.split(",").map((a) => a.trim()) : DEFAULT_AREAS;
    const bad = areas.filter((a) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a));
    if (areas.length === 0 || bad.length > 0) {
      ctx.err(`superbrain init: areas must be lower-case words joined by hyphens, got ${bad.map((b) => `"${b}"`).join(", ") || "none"}.
`);
      return 1;
    }
    let paths = ctx.paths;
    if (typeof ctx.values.store === "string") {
      const store = path14.resolve(ctx.cwd, ctx.values.store);
      paths = resolvePaths({ ...ctx.env, SUPERBRAIN_STORE: store });
      const cfg = readHomeConfig(paths.config);
      atomicWrite(paths.config, `${JSON.stringify({ ...cfg, store }, null, 2)}
`);
    }
    if (readStoreConfig(paths)) {
      ctx.out(`store already initialised at ${paths.store}; nothing changed
`);
      return 0;
    }
    const content = contentDir(ctx.env);
    for (const folder of KIND_FOLDERS) writeIfAbsent(path14.join(paths.store, folder, "README.md"), readmeFor(content, folder));
    for (const area of areas) writeIfAbsent(path14.join(paths.machine, "topics", `${area}.md`), `# Topics: ${area}

Each topic is a "## <slug>" entry with topic_type, description, borders, aliases, status, decided and reason.
`);
    writeIfAbsent(path14.join(paths.store, ".gitignore"), GITIGNORE);
    writeIfAbsent(paths.storeConfig, `${JSON.stringify({ format: 1, areas, owner: null }, null, 2)}
`);
    let git = "git not found; the store is not under version control";
    if (!fs18.existsSync(path14.join(paths.store, ".git"))) {
      try {
        execFileSync2("git", ["init", "-q"], { cwd: paths.store, env: ctx.env, stdio: "ignore" });
        git = "git repository created";
      } catch {
        git = "git not found; the store is not under version control";
      }
    } else {
      git = "already a git repository";
    }
    ctx.out(`store created at ${paths.store}
areas: ${areas.join(", ")}
${git}
`);
    return 0;
  }
};

// src/commands/install.ts
import fs24 from "node:fs";
import path21 from "node:path";

// src/adapters/antigravity/index.ts
import fs19 from "node:fs";
import path15 from "node:path";

// src/adapters/antigravity/hooks.ts
var LIMIT = 1e4;
var PRELUDE2 = `import { spawnSync } from "node:child_process";
import fs from "node:fs";

const SHIM = __SHIM__;

function warn(message) {
  process.stderr.write("superbrain: " + message + "\\n");
}

function readInput() {
  try {
    const value = JSON.parse(fs.readFileSync(0, "utf8"));
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

function runShim(args) {
  const r = spawnSync(SHIM, args, { encoding: "utf8", input: "", timeout: 20000 });
  return { failure: r.error ? r.error.message : null, r };
}

function firstLine(text) {
  return String(text || "").trim().split("\\n")[0];
}

${FIT_LINES}`;
var SESSION_START2 = `
const LIMIT = ${LIMIT};

const input = readInput() || {};
const args = ["session", "open"];
if (typeof input.conversationId === "string" && input.conversationId !== "") args.push("--id", input.conversationId);
const { failure, r } = runShim(args);
if (failure || r.status !== 0) {
  warn("session open failed (" + (failure || firstLine(r.stderr) || "exit " + r.status) + "); no memory digest was loaded.");
} else if (r.stdout.trim() !== "") {
  process.stdout.write(JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: fitLines(r.stdout.trim(), LIMIT) } }] }) + "\\n");
}
`;
var BODIES2 = { "session-start": SESSION_START2 };
function hookScript2(event, shim) {
  return `${withShim(PRELUDE2, shim)}${guardedBody(BODIES2[event])}`;
}

// src/adapters/antigravity/index.ts
var ID2 = "antigravity";
var AGENT_DESCRIPTION2 = "The Librarian keeps the user's SuperBrain memory store. Delegate to it for recall, capture, curate, close and rollup jobs; the request names the job and carries today's date and the session id.";
var HOW_TO_CALL2 = "Call the `librarian` subagent with the `invoke_subagent` tool, with a brief naming the job, and in the background for a capture, a curate or a rollup where Antigravity allows it. Antigravity's planner picks a subagent from its description, so name the `librarian` agent in the brief.";
var GROUP = "superbrain";
var HOOKS2 = [
  { event: "session-start", antigravityEvent: "SessionStart" }
];
var hooksDir = (ctx) => path15.join(ctx.paths.home, "hooks");
var script = (ctx, event) => path15.join(hooksDir(ctx), `${ID2}-${event}.mjs`);
var sidecar = (ctx) => path15.join(hooksDir(ctx), `${ID2}-hooks-files.json`);
var command2 = nodeCommand;
function layout2(ctx) {
  if (ctx.scope === "user") {
    const config = path15.join(ctx.userHome, ".gemini", "config");
    return {
      skills: path15.join(config, "skills"),
      agent: path15.join(config, "agents", "librarian.md"),
      instruction: path15.join(ctx.userHome, ".gemini", "AGENTS.md"),
      hooksFile: path15.join(config, "hooks.json")
    };
  }
  const agents = path15.join(ctx.projectDir, ".agents");
  return {
    skills: path15.join(agents, "skills"),
    agent: path15.join(agents, "agents", "librarian.md"),
    instruction: path15.join(ctx.projectDir, "AGENTS.md"),
    hooksFile: path15.join(agents, "hooks.json")
  };
}
function ourGroup(ctx) {
  return Object.fromEntries(HOOKS2.map((h) => [h.antigravityEvent, [{ type: "command", command: command2(script(ctx, h.event)) }]]));
}
function stripGroup(ctx, hooks, original) {
  const group = hooks[GROUP];
  if (!group || typeof group !== "object" || Array.isArray(group)) return;
  const ours = new Set(ourCommands(ctx));
  const hadEvents = original[GROUP] && typeof original[GROUP] === "object" ? original[GROUP] : {};
  const g = group;
  let touched = false;
  for (const [event, entries] of Object.entries(g)) {
    if (!Array.isArray(entries)) continue;
    const kept = entries.filter((e) => !(e && typeof e === "object" && ours.has(e.command ?? "")));
    if (kept.length === entries.length) continue;
    touched = true;
    if (kept.length === 0 && !(event in hadEvents)) delete g[event];
    else g[event] = kept;
  }
  if (touched && Object.keys(g).length === 0 && !(GROUP in original)) delete hooks[GROUP];
}
var ourCommands = (ctx) => HOOKS2.map((h) => command2(script(ctx, h.event)));
var hooksFiles = (ctx) => [.../* @__PURE__ */ new Set([...readFileList(sidecar(ctx)), layout2(ctx).hooksFile])].sort();
function mergedHooks(ctx, file) {
  return mergedJson(file, (doc) => {
    doc[GROUP] = ourGroup(ctx);
  });
}
function build2(ctx) {
  const where2 = layout2(ctx);
  const values3 = { charterPath: where2.agent, howToCallLibrarian: HOW_TO_CALL2 };
  const agent = `---
name: librarian
description: ${AGENT_DESCRIPTION2}
---
${fillPlaceholders(readCharter(ctx.env), ctx, values3)}`;
  const block = fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, values3);
  const scripts = HOOKS2.map((h) => ({ path: script(ctx, h.event), content: hookScript2(h.event, ctx.paths.shim) }));
  const record = { path: sidecar(ctx), content: fileListText(sidecar(ctx), where2.hooksFile) };
  return { where: where2, values: values3, agent, block, hookFiles: [...scripts, record] };
}
var antigravity = {
  id: ID2,
  name: "Antigravity",
  implemented: true,
  detect: ({ userHome, projectDir }) => fs19.existsSync(path15.join(userHome, ".gemini")) || fs19.existsSync(path15.join(projectDir, ".agents", "agents")),
  plan(ctx) {
    const { where: where2, values: values3, agent, block, hookFiles } = build2(ctx);
    const blocks = [{ path: where2.instruction, text: block }];
    const hooks = { path: where2.hooksFile, content: mergedHooks(ctx, where2.hooksFile) };
    return {
      files: [{ path: where2.agent, content: agent }, ...skillFiles(ctx, where2.skills, values3), ...hookFiles, hooks, ...planKeeps(ctx, blocks, [hooks])],
      blocks,
      notes: [
        `merge a "${GROUP}" group with a session start hook into ${where2.hooksFile}`,
        "the pre-write gate is not installed: the PreToolUse refusal and the file path and content fields of a write are not documented precisely enough"
      ]
    };
  },
  install(ctx) {
    const { where: where2, values: values3, agent, block, hookFiles } = build2(ctx);
    const merged = mergedHooks(ctx, where2.hooksFile);
    writeManagedFile(ctx, ID2, where2.agent, agent);
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID2, skill.name, where2.skills, values3);
    writeManagedBlock(ctx, ID2, where2.instruction, block);
    for (const f of hookFiles) writeManagedFile(ctx, ID2, f.path, f.content);
    writeMergedJson(ctx, ID2, where2.hooksFile, merged);
  },
  uninstall(ctx) {
    const ours = ourCommands(ctx);
    const json = ctx.dryRun ? { removed: [], keep: [] } : uninstallJsonFiles(ctx, hooksFiles(ctx), {
      strip: (doc, original) => stripGroup(ctx, doc, original),
      ours,
      held: [...HOOKS2.map((h) => script(ctx, h.event)), sidecar(ctx)]
    });
    return [...json.removed, ...removeRecorded(ctx, ID2, { keep: json.keep })];
  }
};

// src/adapters/codex/index.ts
import fs20 from "node:fs";
import path16 from "node:path";

// src/adapters/codex/hooks.ts
var CONTEXT_BUDGET = 9e3;
var SESSION_START3 = `import { spawnSync } from "node:child_process";
import fs from "node:fs";

const SHIM = __SHIM__;
const BUDGET = ${CONTEXT_BUDGET};

function warn(message) {
  process.stderr.write("superbrain: " + message + "\\n");
}

function sessionId() {
  try {
    const value = JSON.parse(fs.readFileSync(0, "utf8"));
    return value && typeof value.session_id === "string" ? value.session_id : "";
  } catch {
    return "";
  }
}

${FIT_LINES}`;
var SESSION_START_BODY = `
const id = sessionId();
const args = ["session", "open"];
if (id !== "") args.push("--id", id);
const r = spawnSync(SHIM, args, { encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "pipe"] });
if (r.error || r.status !== 0) {
  const why = r.error ? r.error.message : String(r.stderr || "").trim().split("\\n")[0] || "exit " + r.status;
  warn("session open failed (" + why + "); no memory digest was loaded.");
} else if (r.stdout.trim() !== "") {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: fitLines(r.stdout.trim(), BUDGET) } }) + "\\n");
}
`;
function sessionStartScript(shim) {
  return `${withShim(SESSION_START3, shim)}${guardedBody(SESSION_START_BODY)}`;
}

// src/adapters/codex/index.ts
var ID3 = "codex";
function targets(ctx) {
  const user = ctx.scope === "user";
  const instructionDir = user ? path16.join(ctx.userHome, ".codex") : ctx.projectDir;
  const override = path16.join(instructionDir, "AGENTS.override.md");
  return {
    skillsRoot: path16.join(user ? ctx.userHome : ctx.projectDir, ".agents", "skills"),
    instructionFile: fs20.existsSync(override) ? override : path16.join(instructionDir, "AGENTS.md"),
    charterFile: neutralCharterPath(ctx),
    hooksFile: path16.join(user ? ctx.userHome : ctx.projectDir, ".codex", "hooks.json"),
    hooksDir: path16.join(ctx.paths.home, "hooks"),
    script: path16.join(ctx.paths.home, "hooks", `${ID3}-session-start.mjs`),
    sidecar: path16.join(ctx.paths.home, "hooks", `${ID3}-hooks-files.json`)
  };
}
var MATCHER = "startup|resume";
var command3 = nodeCommand;
function addEntry(doc, script2) {
  const groups2 = (doc.hooks ??= {}).SessionStart ??= [];
  const cmd = command3(script2);
  if (groups2.some((g) => g.hooks?.some((x) => x.command === cmd))) return;
  groups2.push({ matcher: MATCHER, hooks: [{ type: "command", command: cmd }] });
}
function values(t) {
  return { charterPath: t.charterFile, howToCallLibrarian: howToCallWithoutSubagents(t.charterFile) };
}
function build3(ctx) {
  const t = targets(ctx);
  const v = values(t);
  const files = skillFiles(ctx, t.skillsRoot, v);
  files.push({ path: t.script, content: sessionStartScript(ctx.paths.shim) });
  files.push({ path: t.sidecar, content: fileListText(t.sidecar, t.hooksFile) });
  const hooks = { path: t.hooksFile, content: mergedJson(t.hooksFile, (doc) => addEntry(doc, t.script)) };
  const blocks = [{ path: t.instructionFile, text: fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, v) }];
  return { t, v, files, hooks, blocks };
}
var codex = {
  id: ID3,
  name: "Codex",
  implemented: true,
  detect: (ctx) => fs20.existsSync(path16.join(ctx.userHome, ".codex")) || fs20.existsSync(path16.join(ctx.projectDir, ".codex")),
  plan(ctx) {
    const { t, files, hooks, blocks } = build3(ctx);
    return {
      files: [...files, hooks, ...planKeeps(ctx, blocks, [hooks])],
      blocks,
      notes: [
        `merge a session start hook into ${t.hooksFile}`,
        "no subagent and no write gate: the host follows the skill itself under the charter"
      ]
    };
  },
  install(ctx) {
    const { t, v, files, hooks, blocks } = build3(ctx);
    for (const f of files) if (!f.path.startsWith(t.skillsRoot + path16.sep)) writeManagedFile(ctx, ID3, f.path, f.content);
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID3, skill.name, t.skillsRoot, v);
    writeManagedBlock(ctx, ID3, blocks[0].path, blocks[0].text);
    writeMergedJson(ctx, ID3, hooks.path, hooks.content);
  },
  uninstall(ctx) {
    const t = targets(ctx);
    const ours = command3(t.script);
    const json = ctx.dryRun ? { removed: [], keep: [] } : uninstallJsonFiles(ctx, /* @__PURE__ */ new Set([...readFileList(t.sidecar), t.hooksFile]), {
      strip: (doc, original) => stripCommandGroups(doc, original, (c) => c === ours),
      ours: [ours],
      held: [t.script, t.sidecar]
    });
    return [...json.removed, ...removeRecorded(ctx, ID3, { keep: json.keep })];
  }
};

// src/adapters/copilot/index.ts
import fs21 from "node:fs";
import path17 from "node:path";

// src/adapters/copilot/hooks.ts
var HOOK_FILE = "superbrain.json";
var OUTPUT_LIMIT = 10 * 1024 * 1024;
var SESSION_START4 = `import { spawnSync } from "node:child_process";
import fs from "node:fs";

const SHIM = __SHIM__;
const LIMIT = ${OUTPUT_LIMIT} - 1024;

function firstLine(text) {
  return String(text || "").trim().split("\\n")[0];
}

${FIT_LINES}
try {
  let input = {};
  try {
    const value = JSON.parse(fs.readFileSync(0, "utf8"));
    if (value && typeof value === "object") input = value;
  } catch {}
  const args = ["session", "open"];
  if (typeof input.sessionId === "string" && input.sessionId !== "") args.push("--id", input.sessionId);
  const r = spawnSync(SHIM, args, { encoding: "utf8", input: "", timeout: 20000, maxBuffer: 64 * 1024 * 1024 });
  if (r.error || r.status !== 0) {
    process.stderr.write("superbrain: session open failed (" + (r.error ? r.error.message : firstLine(r.stderr) || "exit " + r.status) + "); no memory digest was loaded.\\n");
  } else if (r.stdout.trim() !== "") {
    process.stdout.write(JSON.stringify({ additionalContext: fitLines(r.stdout.trim(), LIMIT, (s) => Buffer.byteLength(s)) }) + "\\n");
  }
} catch (e) {
  process.stderr.write("superbrain: the session start hook failed (" + firstLine(e && e.message) + ").\\n");
}
`;
function hookScript3(_event, shim) {
  return withShim(SESSION_START4, shim);
}
function hookConfig(script2) {
  const powershell = `node '${script2.replace(/'/g, "''")}'`;
  const entry = { type: "command", bash: nodeCommand(script2), powershell, cwd: ".", timeoutSec: 30 };
  return `${JSON.stringify({ version: 1, hooks: { sessionStart: [entry] } }, null, 2)}
`;
}

// src/adapters/copilot/index.ts
var ID4 = "copilot";
var AGENT_DESCRIPTION3 = "The Librarian keeps the SuperBrain memory store. Use it to recall from memory, capture a decision, lesson or to-do, curate the store, close a session or write a rollup. Send it a brief that names the job, such as job:recall or job:capture.";
var HOW_TO_CALL3 = 'Send the `librarian` agent a brief naming the job, and run it in the background for a capture, a curate or a rollup where Copilot allows it. In Copilot CLI, select the agent with `/agent`, ask for it by name ("Use the librarian agent to run job:capture ..."), or start a session with `copilot --agent librarian --prompt "..."`.';
function layout3(ctx) {
  const base = ctx.scope === "user" ? path17.join(ctx.userHome, ".copilot") : path17.join(ctx.projectDir, ".github");
  return {
    base,
    agentFile: path17.join(base, "agents", "librarian.agent.md"),
    skillsRoot: path17.join(base, "skills"),
    instructions: path17.join(base, "copilot-instructions.md"),
    hookFile: path17.join(base, "hooks", HOOK_FILE),
    hooksDir: path17.join(ctx.paths.home, "hooks"),
    script: path17.join(ctx.paths.home, "hooks", `${ID4}-session-start.mjs`)
  };
}
function values2(l) {
  return { charterPath: l.agentFile, howToCallLibrarian: HOW_TO_CALL3 };
}
function agentContent(ctx, l) {
  return `---
name: librarian
description: ${JSON.stringify(AGENT_DESCRIPTION3)}
---

${fillPlaceholders(readCharter(ctx.env), ctx, values2(l))}`;
}
function contractText(ctx, l) {
  return fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, values2(l));
}
var copilot = {
  id: ID4,
  name: "GitHub Copilot",
  implemented: true,
  detect: (ctx) => fs21.existsSync(path17.join(ctx.userHome, ".copilot")) || fs21.existsSync(path17.join(ctx.projectDir, ".github")),
  plan(ctx) {
    const l = layout3(ctx);
    const files = [{ path: l.agentFile, content: agentContent(ctx, l) }];
    for (const skill of readSkills(ctx.env)) {
      for (const f of skill.files) {
        files.push({ path: path17.join(l.skillsRoot, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, values2(l)) });
      }
    }
    files.push({ path: l.script, content: hookScript3("session-start", ctx.paths.shim) }, { path: l.hookFile, content: hookConfig(l.script) });
    const blocks = [{ path: l.instructions, text: contractText(ctx, l) }];
    files.push(...planKeeps(ctx, blocks, []));
    return {
      files,
      blocks,
      notes: [
        `session start hook written to ${l.hookFile}`,
        "pre-write gate and Librarian finalise hooks not installed: Copilot documents no file path or content field for a pre-tool hook, and no payload that names a finished subagent"
      ]
    };
  },
  install(ctx) {
    const l = layout3(ctx);
    writeManagedFile(ctx, ID4, l.agentFile, agentContent(ctx, l));
    writeManagedFile(ctx, ID4, l.script, hookScript3("session-start", ctx.paths.shim));
    writeManagedFile(ctx, ID4, l.hookFile, hookConfig(l.script));
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID4, skill.name, l.skillsRoot, values2(l));
    writeManagedBlock(ctx, ID4, l.instructions, contractText(ctx, l));
  },
  uninstall(ctx) {
    return removeRecorded(ctx, ID4);
  }
};

// src/adapters/generic/index.ts
import path18 from "node:path";
var ID5 = "generic";
function layout4(ctx) {
  const charterPath = neutralCharterPath(ctx);
  const root = ctx.scope === "project" ? ctx.projectDir : ctx.userHome;
  return {
    charterPath,
    skillsRoot: path18.join(root, ".agents", "skills"),
    agentsFile: path18.join(ctx.projectDir, "AGENTS.md"),
    contractFile: path18.join(ctx.paths.home, "instructions", "driving-contract.md"),
    values: { charterPath, howToCallLibrarian: howToCallWithoutSubagents(charterPath) }
  };
}
function build4(ctx) {
  const l = layout4(ctx);
  const contract3 = fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, l.values);
  const files = skillFiles(ctx, l.skillsRoot, l.values);
  if (ctx.scope === "user") files.push({ path: l.contractFile, content: contract3 });
  return { l, contract: contract3, files };
}
function pasteLine(file) {
  return `paste the text above into the instruction file your harness always loads (often AGENTS.md); it is also saved at ${file} so a harness can be pointed at it`;
}
var generic = {
  id: ID5,
  name: "Generic AGENTS.md",
  implemented: true,
  detect: () => false,
  plan(ctx) {
    const { l, contract: contract3, files } = build4(ctx);
    if (ctx.scope === "project") {
      const blocks = [{ path: l.agentsFile, text: contract3 }];
      return { files: [...files, ...planKeeps(ctx, blocks, [])], blocks, notes: [] };
    }
    return { files, blocks: [], notes: [pasteLine(l.contractFile)] };
  },
  install(ctx) {
    const { l, contract: contract3 } = build4(ctx);
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID5, skill.name, l.skillsRoot, l.values);
    if (ctx.scope === "project") {
      writeManagedBlock(ctx, ID5, l.agentsFile, contract3);
      return;
    }
    writeManagedFile(ctx, ID5, l.contractFile, contract3);
    if (!ctx.dryRun) ctx.out(`
${contract3.trimEnd()}

${ID5}: ${pasteLine(l.contractFile)}
`);
  },
  uninstall(ctx) {
    return removeRecorded(ctx, ID5);
  }
};

// src/adapters/grok-build/index.ts
import fs22 from "node:fs";
import path19 from "node:path";

// src/adapters/grok-build/hooks.ts
var CONTEXT_CAP = 1e4;
var PRELUDE3 = `import { spawnSync } from "node:child_process";
import fs from "node:fs";

const SHIM = __SHIM__;
const CAP = ${CONTEXT_CAP};

function warn(message) {
  process.stderr.write("superbrain: " + message + "\\n");
}

function readInput() {
  try {
    const value = JSON.parse(fs.readFileSync(0, "utf8"));
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

function firstLine(text) {
  return String(text || "").trim().split("\\n")[0];
}

${FIT_LINES}
function sessionOpen(id) {
  const args = ["session", "open"];
  if (typeof id === "string" && id !== "") args.push("--id", id);
  const r = spawnSync(SHIM, args, { encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "pipe"] });
  if (r.error || r.status !== 0) {
    warn("session open failed (" + (r.error ? r.error.message : firstLine(r.stderr) || "exit " + r.status) + "); no memory digest was loaded.");
    return "";
  }
  return fitLines(r.stdout.trim(), CAP);
}
`;
var SESSION_START5 = `
const input = readInput() || {};
const text = sessionOpen(input.session_id);
if (text !== "") process.stdout.write(JSON.stringify({ additional_context: text }) + "\\n");
`;
var TERMINAL_SESSION_START = `
const input = readInput() || {};
const text = sessionOpen(input.sessionId);
if (text !== "") process.stdout.write(text + "\\n");
`;
var BODIES3 = { "session-start": SESSION_START5, "terminal-session-start": TERMINAL_SESSION_START };
function hookScript4(event, shim) {
  return `${withShim(PRELUDE3, shim)}${guardedBody(BODIES3[event])}`;
}

// src/adapters/grok-build/index.ts
var ID6 = "grok-build";
var CURSOR = ".cursor";
var GROK = ".grok";
var AGENT_DESCRIPTION4 = "The Librarian, the only author and curator of the SuperBrain memory store. Use it to recall from the store, capture decisions and facts into it, curate it, close a session and roll up a period. Send it a brief naming the job.";
var HOW_TO_CALL4 = 'Request the `librarian` subagent with the `/librarian` syntax in your prompt, naming the job (for example, "/librarian job:recall ...").';
function configRoot(base) {
  const cursor = fs22.existsSync(path19.join(base, CURSOR));
  const grok = fs22.existsSync(path19.join(base, GROK));
  return path19.join(base, grok && !cursor ? GROK : CURSOR);
}
function baseDir(ctx) {
  return ctx.scope === "user" ? ctx.userHome : ctx.projectDir;
}
function layout5(ctx) {
  const root = configRoot(baseDir(ctx));
  const hooksDir2 = path19.join(ctx.paths.home, "hooks");
  const terminal = path19.basename(root) === GROK;
  const event = terminal ? "terminal-session-start" : "session-start";
  return {
    terminal,
    event,
    script: path19.join(hooksDir2, `${ID6}-${event}.mjs`),
    hooksJson: path19.join(root, "hooks.json"),
    terminalHookFile: path19.join(root, "hooks", "superbrain.json"),
    sidecar: path19.join(hooksDir2, `${ID6}-hooks-json.json`),
    skillsRoot: path19.join(root, "skills"),
    agentFile: path19.join(root, "agents", "librarian.md"),
    instructionFile: ctx.scope === "project" ? path19.join(ctx.projectDir, "AGENTS.md") : void 0
  };
}
var command4 = nodeCommand;
var TERMINAL_NOTE = "terminal agent: the session-start hook is installed, but the documentation does not say whether its output reaches the model (unconfirmed); the pre-write gate and the Librarian finalise hook are left out";
function addEntry2(cmd) {
  return (doc) => {
    const hooks = doc.hooks ??= {};
    const list = hooks.sessionStart ??= [];
    if (!list.some((e) => e.command === cmd)) list.push({ command: cmd });
  };
}
function stripEntry(cmd) {
  return (doc, original) => {
    const hooks = doc.hooks;
    if (!hooks || !Array.isArray(hooks.sessionStart)) return;
    const kept = hooks.sessionStart.filter((e) => e?.command !== cmd);
    if (kept.length === hooks.sessionStart.length) return;
    const had = original.hooks;
    if (kept.length === 0 && !(had && "sessionStart" in had)) delete hooks.sessionStart;
    else hooks.sessionStart = kept;
    if (Object.keys(hooks).length === 0 && !had) delete doc.hooks;
  };
}
var onlyVersion = (doc) => Object.keys(doc).every((k) => k === "version");
function terminalHookFile(cmd) {
  return `${JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: "command", command: cmd, timeout: 30 }] }] } }, null, 2)}
`;
}
function agentContent2(ctx, agentFile2) {
  const charter = fillPlaceholders(readCharter(ctx.env), ctx, { charterPath: agentFile2, howToCallLibrarian: HOW_TO_CALL4 });
  return `---
description: ${AGENT_DESCRIPTION4}
---
${charter}`;
}
function contract2(ctx, agentFile2) {
  return fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, { charterPath: agentFile2, howToCallLibrarian: HOW_TO_CALL4 });
}
var grokBuild = {
  id: ID6,
  name: "Grok Build (formerly Cursor)",
  implemented: true,
  detect: ({ userHome, projectDir }) => [userHome, projectDir].some((base) => fs22.existsSync(path19.join(base, CURSOR)) || fs22.existsSync(path19.join(base, GROK))),
  plan(ctx) {
    const l = layout5(ctx);
    const { skillsRoot, agentFile: agentFile2, instructionFile } = l;
    const values3 = { charterPath: agentFile2, howToCallLibrarian: HOW_TO_CALL4 };
    const files = [{ path: agentFile2, content: agentContent2(ctx, agentFile2) }];
    for (const skill of readSkills(ctx.env)) {
      for (const f of skill.files) {
        files.push({ path: path19.join(skillsRoot, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, values3) });
      }
    }
    const cmd = command4(l.script);
    files.push({ path: l.script, content: hookScript4(l.event, ctx.paths.shim) });
    const notes = [];
    const merged = [];
    if (l.terminal) {
      files.push({ path: l.terminalHookFile, content: terminalHookFile(cmd) });
      notes.push(TERMINAL_NOTE);
    } else {
      merged.push({ path: l.hooksJson, content: mergedJson(l.hooksJson, addEntry2(cmd), { version: 1 }) });
      files.push(merged[0]);
      files.push({ path: l.sidecar, content: fileListText(l.sidecar, l.hooksJson) });
      notes.push(`merge a sessionStart hook into ${l.hooksJson}; the pre-write gate and the Librarian finalise hook are left out`);
    }
    const blocks = instructionFile ? [{ path: instructionFile, text: contract2(ctx, agentFile2) }] : [];
    if (!instructionFile) {
      notes.push("user scope: no user-level instruction file is documented for this harness, so the driving contract is installed only with --scope project");
    }
    files.push(...planKeeps(ctx, blocks, merged));
    return { files, blocks, notes };
  },
  install(ctx) {
    const l = layout5(ctx);
    const { skillsRoot, agentFile: agentFile2, instructionFile } = l;
    const values3 = { charterPath: agentFile2, howToCallLibrarian: HOW_TO_CALL4 };
    const cmd = command4(l.script);
    const merged = l.terminal ? null : mergedJson(l.hooksJson, addEntry2(cmd), { version: 1 });
    writeManagedFile(ctx, ID6, agentFile2, agentContent2(ctx, agentFile2));
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID6, skill.name, skillsRoot, values3);
    if (instructionFile) writeManagedBlock(ctx, ID6, instructionFile, contract2(ctx, agentFile2));
    writeManagedFile(ctx, ID6, l.script, hookScript4(l.event, ctx.paths.shim));
    if (l.terminal) {
      writeManagedFile(ctx, ID6, l.terminalHookFile, terminalHookFile(cmd));
      return;
    }
    writeManagedFile(ctx, ID6, l.sidecar, fileListText(l.sidecar, l.hooksJson));
    writeMergedJson(ctx, ID6, l.hooksJson, merged);
  },
  uninstall(ctx) {
    const l = layout5(ctx);
    const script2 = path19.join(path19.dirname(l.script), `${ID6}-session-start.mjs`);
    const ours = command4(script2);
    const json = ctx.dryRun ? { removed: [], keep: [] } : uninstallJsonFiles(ctx, /* @__PURE__ */ new Set([...readFileList(l.sidecar), l.hooksJson]), {
      strip: stripEntry(ours),
      ours: [ours],
      held: [script2, l.sidecar],
      isEmpty: onlyVersion
    });
    return [...json.removed, ...removeRecorded(ctx, ID6, { keep: json.keep })];
  }
};

// src/adapters/opencode/index.ts
import fs23 from "node:fs";
import path20 from "node:path";

// src/adapters/opencode/plugin.ts
var BODY = `import { Plugin } from "@opencode/plugin"
import { spawnSync } from "node:child_process"

const SHIM = __SHIM__
const LIMIT = 10000

function warn(message) {
  console.error("superbrain: " + message)
}

__FIT__

function openSession() {
  try {
    const r = spawnSync(SHIM, ["session", "open"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 20000 })
    if (r.error || r.status !== 0) {
      const why = r.error ? r.error.message : String(r.stderr || "").trim().split("\\n")[0] || "exit " + r.status
      warn("session open failed (" + why + "); no memory digest was loaded.")
      return ""
    }
    return fitLines(String(r.stdout).trim(), LIMIT)
  } catch (e) {
    warn("session open failed (" + (e && e.message) + "); no memory digest was loaded.")
    return ""
  }
}

export default Plugin.define({
  id: "superbrain",
  async setup(ctx) {
    try {
      let pending = openSession()
      if (pending === "") return
      await ctx.session.hook("context", (event) => {
        if (pending === "") return
        try {
          event.system.push({ type: "text", text: pending })
        } catch (e) {
          warn("could not add the memory digest (" + (e && e.message) + ").")
        }
        pending = ""
      })
    } catch (e) {
      warn("could not register the memory digest (" + String(e && e.message).split("\\n")[0] + ").")
    }
  },
})
`;
function pluginSource(shim) {
  return BODY.replace("__SHIM__", () => JSON.stringify(shim)).replace("__FIT__", () => FIT_LINES.trim());
}

// src/adapters/opencode/index.ts
var ID7 = "opencode";
var DESCRIPTION = "The Librarian keeps the user's long-term memory store. Call it by name to recall from the store, capture what a session learned, curate, close a session or roll up. It alone writes in the store.";
var HOW_TO_CALL5 = 'Call the Librarian by prompting for it, in the form "Use the librarian subagent to run job:capture ...", and give it a brief naming the job (`job:recall`, `job:capture`, `job:curate`, `job:close` or `job:rollup`), with today\'s date and the session id. Do not wait for it to be chosen from its description. Do not work in the store yourself.';
function places(ctx) {
  if (ctx.scope === "user") {
    const base = path20.join(ctx.userHome, ".config", "opencode");
    return { agentFile: path20.join(base, "agents", "librarian.md"), pluginFile: path20.join(base, "plugins", "superbrain.js"), skillsRoot: path20.join(base, "skills"), instructionFile: path20.join(base, "AGENTS.md") };
  }
  return {
    agentFile: path20.join(ctx.projectDir, ".opencode", "agents", "librarian.md"),
    pluginFile: path20.join(ctx.projectDir, ".opencode", "plugins", "superbrain.js"),
    skillsRoot: path20.join(ctx.projectDir, ".agents", "skills"),
    instructionFile: path20.join(ctx.projectDir, "AGENTS.md")
  };
}
function agentContent3(ctx) {
  const header = `---
description: ${DESCRIPTION}
mode: subagent
---
`;
  return header + fillPlaceholders(readCharter(ctx.env), ctx);
}
function contractText2(ctx, p) {
  const filled = readInstruction(ctx.env, "driving-contract").replaceAll("{{HOW_TO_CALL_LIBRARIAN}}", () => HOW_TO_CALL5);
  return fillPlaceholders(filled, ctx, { charterPath: p.agentFile }).replace(/\n+$/, "");
}
var opencode = {
  id: ID7,
  name: "OpenCode",
  implemented: true,
  detect: (ctx) => fs23.existsSync(path20.join(ctx.userHome, ".config", "opencode")) || fs23.existsSync(path20.join(ctx.projectDir, ".opencode")),
  plan(ctx) {
    const p = places(ctx);
    const blocks = [{ path: p.instructionFile, text: contractText2(ctx, p) }];
    return {
      files: [
        { path: p.agentFile, content: agentContent3(ctx) },
        { path: p.pluginFile, content: pluginSource(ctx.paths.shim) },
        ...skillFiles(ctx, p.skillsRoot, { charterPath: p.agentFile }),
        ...planKeeps(ctx, blocks, [])
      ],
      blocks,
      notes: [
        `plugin ${p.pluginFile} runs session open when OpenCode loads it and adds the output to the model's context on the first turn only`,
        "no pre-write gate (the plugin documentation does not show a write tool's input fields) and no finalise hook (no event identifies the Librarian finishing); the driving contract tells the host to run finalise"
      ]
    };
  },
  install(ctx) {
    const p = places(ctx);
    writeManagedFile(ctx, ID7, p.agentFile, agentContent3(ctx));
    writeManagedFile(ctx, ID7, p.pluginFile, pluginSource(ctx.paths.shim));
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID7, skill.name, p.skillsRoot, { charterPath: p.agentFile });
    writeManagedBlock(ctx, ID7, p.instructionFile, contractText2(ctx, p));
  },
  uninstall(ctx) {
    return removeRecorded(ctx, ID7);
  }
};

// src/adapters/index.ts
var adapters = [claudeCode, copilot, codex, grokBuild, antigravity, opencode, generic];
function findAdapter(id) {
  return adapters.find((a) => a.id === id);
}

// src/commands/install.ts
import { fileURLToPath as fileURLToPath2 } from "node:url";

// src/commands/types.ts
var NOT_IMPLEMENTED = 2;

// src/commands/install.ts
var HARNESS_CORE = "core";
function appSource() {
  const here = fileURLToPath2(import.meta.url);
  if (here.endsWith(".mjs")) return here;
  const root = packageRoot();
  const bundle = root ? path21.join(root, "dist", "superbrain.mjs") : "";
  if (!bundle || !fs24.existsSync(bundle)) throw new Error("no bundled app found; run `npm run build` first");
  return bundle;
}
function copyTree(from, to) {
  fs24.rmSync(to, { recursive: true, force: true });
  fs24.cpSync(from, to, { recursive: true });
}
var shellQuote2 = (value) => `'${value.replaceAll("'", "'\\''")}'`;
function shimScript(ctx) {
  const p = ctx.paths;
  const defaults = [["SUPERBRAIN_HOME", p.home]];
  if (ctx.env.SUPERBRAIN_STORE) defaults.push(["SUPERBRAIN_STORE", p.store]);
  const lines = defaults.map(([name, value]) => `if [ -z "\${${name}:-}" ]; then ${name}=${shellQuote2(value)}; export ${name}; fi`);
  return `#!/bin/sh
${lines.join("\n")}
exec node ${shellQuote2(p.appFile)} "$@"
`;
}
function installCore(ctx) {
  const p = ctx.paths;
  const source = appSource();
  if (path21.resolve(source) !== path21.resolve(p.appFile)) {
    atomicWrite(p.appFile, fs24.readFileSync(source), 420);
  }
  atomicWrite(path21.join(p.appDir, "package.json"), `${JSON.stringify({ name: "superbrain", version: VERSION, type: "module" }, null, 2)}
`);
  const content = contentDir(ctx.env);
  if (content && path21.resolve(content) !== path21.resolve(p.appDir, "content")) copyTree(content, path21.join(p.appDir, "content"));
  else if (!content) ctx.err("superbrain install: warning: no packaged content found; adapters that need it will fail\n");
  atomicWrite(p.shim, shimScript(ctx), 493);
  fs24.chmodSync(p.shim, 493);
  recordEntry(p, { harness: HARNESS_CORE, kind: "file", path: p.appFile });
  recordEntry(p, { harness: HARNESS_CORE, kind: "file", path: p.shim });
}
function orchestratorFile(p) {
  return path21.join(p.home, "instructions", "for-orchestrators.md");
}
function orchestratorCharterFile(p) {
  return path21.join(p.home, "instructions", "librarian-charter.md");
}
function installOrchestratorText(ctx) {
  const charterPath = orchestratorCharterFile(ctx.paths);
  const charter = fillPlaceholders(readCharter(ctx.env), ctx, { charterPath, howToCallLibrarian: howToCallWithoutSubagents(charterPath) });
  const file = orchestratorFile(ctx.paths);
  writeManagedFile(ctx, HARNESS_CORE, charterPath, charter);
  writeManagedFile(ctx, HARNESS_CORE, file, fillPlaceholders(readInstruction(ctx.env, "for-orchestrators"), ctx, { charterPath }));
  return file;
}
async function installLocked(ctx, selected, opts) {
  const adapterCtx = {
    scope: opts.scope,
    paths: ctx.paths,
    userHome: ctx.paths.userHome,
    projectDir: ctx.cwd,
    env: ctx.env,
    dryRun: opts.dryRun,
    out: ctx.out,
    err: ctx.err
  };
  if (opts.dryRun) {
    ctx.out(`would copy the app to ${ctx.paths.appFile}
would write the shim ${ctx.paths.shim}
would write the orchestrator text ${orchestratorFile(ctx.paths)}
`);
    if (!readStoreConfig(ctx.paths)) ctx.out(`would create the store at ${ctx.paths.store}
`);
    for (const a of selected) {
      const plan2 = a.plan(adapterCtx);
      ctx.out(`${a.id}:
`);
      for (const f of plan2.files) ctx.out(`  write ${f.path}
`);
      for (const b of plan2.blocks) ctx.out(`  insert marked block in ${b.path}
`);
      for (const n of plan2.notes) ctx.out(`  note: ${n}
`);
    }
    return 0;
  }
  if (!readStoreConfig(ctx.paths)) {
    const code3 = await init.run({ ...ctx, values: {}, positionals: [] });
    if (code3 !== 0) return code3;
  }
  installCore(ctx);
  ctx.out(`app installed at ${ctx.paths.appFile}
shim at ${ctx.paths.shim}
`);
  const orchestrator = installOrchestratorText({ ...adapterCtx, scope: "user" });
  ctx.out(`for an orchestrator of your own, paste ${orchestrator} into its instructions
`);
  let code2 = 0;
  if (selected.length === 0) ctx.out("no supported harness detected; name one with --harness <name>, or use --harness generic for any other harness\n");
  for (const a of selected) {
    if (!a.implemented) {
      ctx.out(`${a.id}: not implemented yet
`);
      code2 = Math.max(code2, NOT_IMPLEMENTED);
      continue;
    }
    try {
      a.install(adapterCtx);
      ctx.out(`${a.id}: installed
`);
    } catch (e) {
      ctx.err(`${a.id}: install failed: ${e.message}
`);
      code2 = 1;
    }
  }
  return code2;
}
async function installWith(ctx, selected, opts) {
  if (opts.dryRun) return installLocked(ctx, selected, opts);
  return withLockAsync(ctx.paths.installLock, () => installLocked(ctx, selected, opts), { timeoutMs: INSTALL_LOCK_WAIT_MS });
}
var install2 = {
  name: "install",
  summary: "install the app and wire it into a harness",
  usage: "superbrain install [--harness <name>|--all] [--scope user|project] [--dry-run]",
  options: { harness: { type: "string" }, all: { type: "boolean" }, scope: { type: "string" }, "dry-run": { type: "boolean" } },
  async run(ctx) {
    const stray = rejectStrayArguments(ctx, "install");
    if (stray !== 0) return stray;
    if (ctx.values.all === true && typeof ctx.values.harness === "string") {
      ctx.err("superbrain install: --all and --harness cannot be used together.\n");
      return 1;
    }
    const scope = ctx.values.scope ?? "user";
    if (scope !== "user" && scope !== "project") {
      ctx.err(`superbrain install: --scope must be user or project, got "${scope}".
`);
      return 1;
    }
    let selected;
    if (typeof ctx.values.harness === "string") {
      const a = findAdapter(ctx.values.harness);
      if (!a) {
        ctx.err(`superbrain install: unknown harness "${ctx.values.harness}". Known: ${adapters.map((x) => x.id).join(", ")}.
`);
        return 1;
      }
      selected = [a];
    } else {
      const probe = { userHome: ctx.paths.userHome, projectDir: ctx.cwd, env: ctx.env };
      selected = adapters.filter((a) => a.detect(probe));
      if (selected.length > 0) ctx.out(`detected: ${selected.map((a) => a.id).join(", ")}
`);
    }
    return installWith(ctx, selected, { scope, dryRun: ctx.values["dry-run"] === true });
  }
};

// src/commands/lint.ts
var lint = {
  name: "lint",
  summary: "check notes against the schema",
  usage: "superbrain lint [paths...]",
  options: {},
  run(ctx) {
    const { files, problems } = resolveTargets(ctx.paths, ctx.positionals, ctx.cwd);
    const report = lintFiles(ctx.paths, files, { checkDuplicates: ctx.positionals.length === 0 });
    const registers = ctx.positionals.length === 0 ? lintRegisters(ctx.paths) : [];
    const all = summarise([...problems, ...registers, ...report.entries], report.notes);
    ctx.out(formatReport(all));
    return all.errors > 0 ? 1 : 0;
  }
};

// src/commands/migrate.ts
import path27 from "node:path";

// src/migrate/apply.ts
import fs29 from "node:fs";
import path26 from "node:path";

// src/migrate/brief.ts
import fs28 from "node:fs";
import path25 from "node:path";

// src/migrate/log.ts
import fs25 from "node:fs";
import path22 from "node:path";
var ROW = /^- `(.+?)` -> (?:`(.+)`|(skipped.*))$/;
function metaDir(p) {
  return path22.join(p.machine, "meta");
}
function readLogs(p) {
  const rows = [];
  let names = [];
  try {
    names = fs25.readdirSync(metaDir(p)).filter((n) => /^migration-.*\.md$/.test(n));
  } catch {
    return { rows };
  }
  for (const n of names) {
    let source = "";
    let label2 = "";
    for (const line of fs25.readFileSync(path22.join(metaDir(p), n), "utf8").split("\n")) {
      if (line.startsWith("source: ")) source = line.slice(8);
      else if (line.startsWith("label: ")) label2 = line.slice(7);
      else {
        const m = ROW.exec(line);
        if (m) rows.push({ source, label: label2, src: m[1], dest: m[2] ?? m[3] });
      }
    }
  }
  return { rows };
}
function writeLog(p, today, text) {
  let name = `migration-${today}.md`;
  for (let n = 2; fs25.existsSync(path22.join(metaDir(p), name)); n++) name = `migration-${today}-${n}.md`;
  atomicWrite(path22.join(metaDir(p), name), text);
  return `.machine/meta/${name}`;
}

// src/migrate/plan.ts
import fs27 from "node:fs";
import path24 from "node:path";

// src/migrate/source.ts
import crypto4 from "node:crypto";
import fs26 from "node:fs";
import path23 from "node:path";
var LEGACY_FOLDERS = ["projects", "people", "decisions", "lessons", "capture", "daily", "sessions", "meta"];
function expand(p, userHome) {
  if (p === "~") return userHome;
  if (p.startsWith("~/")) return path23.join(userHome, p.slice(2));
  return p;
}
function isDir(p) {
  try {
    return fs26.statSync(p).isDirectory();
  } catch {
    return false;
  }
}
function readTrimmed(file) {
  try {
    return fs26.readFileSync(file, "utf8").trim();
  } catch {
    return "";
  }
}
function defaultSource(paths) {
  const raw = readTrimmed(path23.join(paths.home, "vault-path"));
  if (raw !== "") {
    const chosen = path23.resolve(paths.home, expand(raw, paths.userHome));
    if (isDir(chosen)) return chosen;
  }
  const vault = path23.join(paths.home, "vault");
  return isDir(vault) ? vault : null;
}
function inside(child, parent) {
  const rel = path23.relative(parent, child);
  return rel === "" || !rel.startsWith("..") && !path23.isAbsolute(rel);
}
function real(p) {
  try {
    return fs26.realpathSync(p);
  } catch {
    return path23.resolve(p);
  }
}
function hashOf(bytes) {
  return crypto4.createHash("sha256").update(bytes).digest("hex");
}
function walk2(root, dir, out, counters) {
  for (const e of fs26.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
    const abs = path23.join(dir, e.name);
    const rel = path23.relative(root, abs).split(path23.sep).join("/");
    if (e.isDirectory()) {
      if (e.name.startsWith(".") && e.name !== ".trash") continue;
      walk2(root, abs, out, counters);
    } else if (e.isFile() && e.name.endsWith(".md")) {
      let text = null;
      let hash = null;
      try {
        const bytes = fs26.readFileSync(abs);
        text = bytes.toString("utf8");
        hash = hashOf(bytes);
      } catch {
        text = null;
      }
      out.push({ rel, abs, trash: rel.startsWith(".trash/"), text, hash });
    } else {
      counters.ignored++;
    }
  }
}
function openSource(from, storeDir) {
  if (!isDir(from)) return { ok: false, error: `superbrain migrate: ${from} is not a folder.
` };
  const root = real(from);
  const store = real(storeDir);
  if (inside(root, store)) return { ok: false, error: `superbrain migrate: ${from} is the store or inside it; the store cannot be its own source.
` };
  if (inside(store, root)) return { ok: false, error: `superbrain migrate: ${from} contains the store at ${storeDir}; choose the folder of notes itself.
` };
  const files = [];
  const counters = { ignored: 0 };
  walk2(root, root, files, counters);
  const layout6 = LEGACY_FOLDERS.filter((f) => isDir(path23.join(root, f))).length;
  const legacy = fs26.existsSync(path23.join(root, ".superbrain")) || layout6 >= 3;
  return { ok: true, source: { root, display: path23.resolve(from), legacy, files, ignored: counters.ignored } };
}

// src/migrate/text.ts
function slugify(raw) {
  return raw.toLowerCase().replace(/\.md$/, "").replace(/\d{4}-\d{2}-\d{2}/g, " ").replace(/(^|[^a-z0-9])m-\d+(?![a-z0-9])/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function cutAtHyphen(slug, max = MAX_NAME) {
  if (slug.length <= max) return slug;
  const cut = slug.slice(0, max);
  const at = cut.lastIndexOf("-");
  return (at > 0 ? cut.slice(0, at) : cut).replace(/-+$/, "");
}
function cutAtWord(text, max = MAX_SUMMARY) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return (at > 0 ? cut.slice(0, at) : cut).trimEnd();
}
function isoDate(value) {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(value ?? ""));
  return m ? m[1] : void 0;
}
function* bodyLines(body) {
  let fenced = false;
  for (const line of body.split("\n")) {
    if (/^```/.test(line)) {
      yield { line, fenced: true };
      fenced = !fenced;
      continue;
    }
    yield { line, fenced };
  }
}
function firstHeading(body) {
  for (const { line, fenced } of bodyLines(body)) {
    if (fenced) continue;
    const m = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) return m[1];
  }
  return void 0;
}
function deriveSummary(body) {
  const heading = firstHeading(body);
  if (heading) return cutAtWord(heading);
  const paragraph = [];
  for (const { line, fenced } of bodyLines(body)) {
    if (fenced) continue;
    const t = line.trim();
    if (t === "") {
      if (paragraph.length > 0) break;
      continue;
    }
    if (/^(---|\|)/.test(t)) continue;
    paragraph.push(t.replace(/^(>|[-*+]|\d+\.)\s+/, ""));
  }
  const text = paragraph.join(" ");
  if (text === "") return void 0;
  const end = /[.!?](\s|$)/.exec(text);
  return cutAtWord(end ? text.slice(0, end.index + 1) : text);
}
function demoteHeadings(body) {
  return [...bodyLines(body)].map(({ line, fenced }) => {
    if (fenced) return line;
    const m = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    return m ? `**${m[1]}**` : line;
  }).join("\n");
}
var WIKILINK = /\[\[([^\]|#\n]+)(#[^\]|\n]*)?(\|[^\]\n]*)?\]\]/g;
function rewriteLinks(text, resolve) {
  return text.replace(WIKILINK, (whole, target, anchor = "", alias = "") => {
    const to = resolve(target.trim());
    return to === void 0 ? whole : `[[${to}${anchor}${alias}]]`;
  });
}

// src/migrate/plan.ts
var SESSION_CONSTANT = "migration-from-superbrain-0.x";
var GENERAL_TOPIC = "migrated-notes";
var UNFILED_DIR = ".machine/migration/unfiled";
var KIND_OF_TYPE = {
  project: "projects",
  person: "people",
  decision: "decisions",
  lesson: "lessons",
  daily: "daily",
  session: "sessions"
};
var CONSUMED = /* @__PURE__ */ new Set(["type", "status", "created", "updated", "project", "superbrain", "superseded_by"]);
var singleLine = (v) => typeof v === "string" && v.trim() !== "" && !v.includes("\n") ? v.trim() : void 0;
function mtimeDate(abs) {
  return fs27.statSync(abs).mtime.toISOString().slice(0, 10);
}
function sessionDate(stem2) {
  const m = /-(\d{9,13})$/.exec(stem2);
  if (!m) return void 0;
  const n = Number(m[1]);
  const d = new Date(m[1].length > 10 ? n : n * 1e3);
  return Number.isNaN(d.getTime()) ? void 0 : d.toISOString().slice(0, 10);
}
function resolveTopic(register, slug) {
  if (!register) return slug;
  if (register.some((e) => e.slug === slug)) return slug;
  return register.find((e) => aliasesOf(e).includes(slug))?.slug ?? slug;
}
function statusFor(folder, raw, superseded) {
  const flexible = folder === "decisions" || folder === "lessons";
  if (flexible && superseded) return { status: "superseded" };
  if (flexible && raw === "archived") return { status: "archived", archiveReason: "archived in the earlier store" };
  return { status: "active" };
}
function planMigration(opts) {
  const { paths, source, area, today } = opts;
  const label2 = source.legacy ? "superbrain-0.x" : `folder:${path24.basename(source.root)}`;
  const register = loadRegisters(paths, [area]).get(area);
  const logs = readLogs(paths);
  const sameSourceLogged = logs.rows.some((r) => r.source === source.display && r.label === label2);
  const hashed = /* @__PURE__ */ new Map();
  const unhashed = /* @__PURE__ */ new Set();
  for (const n of listNotes(paths.store)) {
    try {
      const d = parseNote(fs27.readFileSync(n.abs, "utf8")).data;
      if (d.migrated_from !== label2 || typeof d.migrated_path !== "string") continue;
      if (typeof d.migrated_source === "string" && typeof d.migrated_hash === "string") {
        if (d.migrated_source === source.root) hashed.set(d.migrated_path, (hashed.get(d.migrated_path) ?? /* @__PURE__ */ new Set()).add(d.migrated_hash));
      } else if (d.migrated_source === void 0 && sameSourceLogged) {
        unhashed.add(d.migrated_path);
      }
    } catch {
      continue;
    }
  }
  const storedAs = (dest, hash) => {
    try {
      return hashOf(fs27.readFileSync(path24.join(paths.store, dest))) === hash;
    } catch {
      return false;
    }
  };
  const items = [];
  const candidates = [];
  const used = /* @__PURE__ */ new Map();
  const unfiledOf = /* @__PURE__ */ new Map();
  const take = (folder, name) => used.has(`${folder}/${name}`) || fs27.existsSync(path24.join(paths.store, folder, `${name}.md`));
  for (const file of source.files) {
    const item = { file, legacyType: "(none)", fate: "unfiled" };
    items.push(item);
    if (file.trash) {
      Object.assign(item, { fate: "skipped", legacyType: "(trash)", reason: "soft-deleted in the earlier store" });
      continue;
    }
    if (file.text === null) {
      Object.assign(item, { fate: "skipped", reason: "the file could not be read" });
      continue;
    }
    const hash = file.hash;
    const known = hashed.get(file.rel);
    if (known?.has(hash)) {
      Object.assign(item, { fate: "already", dest: `${UNFILED_DIR}/${file.rel}` });
      continue;
    }
    if (known) item.changed = "its content differs from what an earlier run migrated from this source";
    else if (unhashed.has(file.rel)) {
      Object.assign(item, { fate: "already", dest: `${UNFILED_DIR}/${file.rel}`, oldRule: true });
      continue;
    }
    const plainDest = `${UNFILED_DIR}/${file.rel}`;
    const ext = path24.posix.extname(file.rel);
    const taggedDest = `${UNFILED_DIR}/${file.rel.slice(0, file.rel.length - ext.length)}-${hash.slice(0, 8)}${ext}`;
    const copied = [plainDest, taggedDest].find((d) => storedAs(d, hash));
    if (copied) {
      Object.assign(item, { fate: "already", dest: copied });
      continue;
    }
    const unfiledDest = fs27.existsSync(path24.join(paths.store, plainDest)) ? taggedDest : plainDest;
    if (unfiledDest === taggedDest) item.collision = `${plainDest} is taken by a different file; copied to ${taggedDest} instead`;
    item.dest = unfiledDest;
    unfiledOf.set(item, unfiledDest);
    const note = parseNote(file.text);
    if (note.hasFrontMatter && !note.error) item.legacyType = String(note.data.type ?? "").trim().toLowerCase() || "(none)";
    if (!source.legacy) {
      item.reason = "not a SuperBrain 0.x vault, so every note is filed by judgement";
      continue;
    }
    if (note.error) {
      item.reason = `the front matter cannot be read (${note.error.split("\n")[0]})`;
      continue;
    }
    const folder = KIND_OF_TYPE[item.legacyType];
    if (!folder) {
      item.reason = item.legacyType === "(none)" ? "no type" : `type "${item.legacyType}" has no kind of the same meaning`;
      continue;
    }
    const built = buildCandidate(item, folder, note.data, note.body, { paths, register, area, take });
    if ("reason" in built) {
      item.reason = built.reason;
      continue;
    }
    candidates.push(built);
    used.set(`${built.folder}/${built.name}`, file.rel);
  }
  const keyOf = (f) => f.rel.replace(/\.md$/, "");
  const stems = /* @__PURE__ */ new Map();
  for (const f of source.files) if (!f.trash) stems.set(path24.posix.basename(keyOf(f)), [...stems.get(path24.posix.basename(keyOf(f))) ?? [], keyOf(f)]);
  let survivors = [...candidates];
  let topics = [];
  const existing = register ?? [];
  for (; ; ) {
    const names = new Map(survivors.map((c) => [keyOf(c.item.file), `${c.folder}/${c.name}`]));
    const resolve = (target) => {
      const t = target.replace(/\.md$/, "");
      if (names.has(t)) return names.get(t);
      const hits = stems.get(t);
      return !t.includes("/") && hits?.length === 1 ? names.get(hits[0]) : void 0;
    };
    topics = collectTopics(survivors, existing, today, label2);
    const registerNow = [...existing, ...topics.map((t) => ({ slug: t.slug, fields: { topic_type: t.type, status: "live" } }))];
    const failed = [];
    for (const c of survivors) {
      c.item.note = render(c, opts, label2, resolve);
      const text = stringifyNote(c.item.note.fields, c.item.note.body);
      const issue = validateNote({ rel: `${c.folder}/${c.name}.md`, text, areas: opts.areas, registers: /* @__PURE__ */ new Map([[area, registerNow]]) }).find((i) => i.level === "error");
      if (issue) {
        c.item.fate = "unfiled";
        c.item.reason = `it would not pass the repository lint (${issue.message})`;
        c.item.dest = unfiledOf.get(c.item);
        c.item.note = void 0;
        c.item.rename = void 0;
        c.item.collision = void 0;
        failed.push(c);
      }
    }
    if (failed.length === 0) break;
    survivors = survivors.filter((c) => !failed.includes(c));
  }
  for (const c of survivors) {
    c.item.fate = "migrate";
    c.item.dest = `${c.folder}/${c.name}.md`;
    c.item.rename = c.item.dest === c.item.file.rel ? void 0 : c.item.dest;
  }
  return { source, label: label2, area, items, topics };
}
function buildCandidate(item, folder, data, body, ctx) {
  const rel = item.file.rel;
  const stem2 = path24.posix.basename(rel, ".md");
  const daily = folder === "daily";
  const archive = folder === "projects" && (rel.startsWith("projects/_archive/") || /-\d{4}-q\d$/i.test(stem2));
  const rawProject = Array.isArray(data.project) ? singleLine(data.project[0]) : singleLine(data.project);
  const projectSlug = rawProject ? slugify(rawProject) : "";
  let name;
  if (daily) {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(stem2) ? stem2 : isoDate(data.created);
    if (!day) return { reason: "its day cannot be told from its name or its created date" };
    name = day;
  } else {
    let base = stem2;
    if (folder === "sessions") base = slugify(firstHeading(body) ?? "") || stem2.replace(/-\d{9,13}$/, "");
    name = cutAtHyphen(slugify(base)) || FOLDER_KIND[folder];
  }
  let collision;
  if (ctx.take(folder, name)) {
    if (daily) return { reason: `a daily for ${name} already exists` };
    const wanted = `${folder}/${name}.md`;
    const word = !archive && folder !== "projects" && projectSlug && !name.includes(projectSlug) ? projectSlug : "";
    let next = word ? cutAtHyphen(`${name}-${word}`) : "";
    for (let n = 2; !next || ctx.take(folder, next); n++) next = `${cutAtHyphen(name, MAX_NAME - String(n).length - 1)}-${n}`;
    collision = `${wanted} is taken; named ${folder}/${next}.md instead`;
    name = next;
  }
  item.collision = collision;
  const fileDate = daily ? name : /^\d{4}-\d{2}-\d{2}/.test(stem2) ? stem2.slice(0, 10) : sessionDate(stem2);
  const created = isoDate(data.created) ?? fileDate ?? mtimeDate(item.file.abs);
  let updated = isoDate(data.updated) ?? created;
  if (updated < created) updated = created;
  const rawStatus = singleLine(data.status);
  const supersededRaw = singleLine(data.superseded_by);
  const session2 = folder === "sessions" ? singleLine(data.session) ?? SESSION_CONSTANT : SESSION_CONSTANT;
  const summary = cutAtWord(singleLine(data.summary) ?? deriveSummary(body) ?? stem2.replace(/[-_]+/g, " "));
  let topic = null;
  if (folder === "projects") {
    const slug = slugify(archive ? stem2.replace(/-\d{4}-q\d$/i, "") : stem2) || "project";
    topic = { slug: resolveTopic(ctx.register, slug), reason: archive ? "the project this quarter's notes belong to, taken from the earlier store's file name" : "the project's own topic, made when the notes were migrated", projectNote: !archive };
  } else if (!daily) {
    if (projectSlug) topic = { slug: resolveTopic(ctx.register, projectSlug), reason: `the earlier store's project field named "${rawProject}"`, projectNote: false };
    else if (folder !== "people") topic = { slug: GENERAL_TOPIC, reason: "the earlier note named no project, so it takes the general migration topic", projectNote: false };
  }
  const status = statusFor(folder, rawStatus, supersededRaw !== void 0).status;
  return { item, folder, name, data, body, summary, created, updated, session: session2, status, rawStatus, rawProject, topic, supersededRaw, daily };
}
function collectTopics(survivors, existing, today, label2) {
  const out = [];
  for (const c of survivors) {
    const t = c.topic;
    if (!t || existing.some((e) => e.slug === t.slug) || out.some((o) => o.slug === t.slug)) continue;
    const hub = survivors.find((s) => s.topic?.slug === t.slug && s.topic.projectNote);
    const reason = `came from the migration of ${label2} on ${today}, run by the user`;
    if (hub) out.push({ slug: t.slug, type: "project", hub: `projects/${hub.name}.md`, description: `The ${t.slug} project, brought in from an earlier store.`, reason });
    else if (t.slug === GENERAL_TOPIC) out.push({ slug: t.slug, type: "general", description: "Notes brought in from an earlier store that named no project of their own.", reason });
    else out.push({ slug: t.slug, type: "general", description: `Notes from an earlier store that named ${t.slug} as their project.`, reason });
  }
  return out;
}
function render(c, opts, label2, resolve) {
  const link = (v) => typeof v === "string" ? rewriteLinks(v, resolve) : Array.isArray(v) ? v.map(link) : v;
  const flexible = c.folder === "decisions" || c.folder === "lessons";
  const fields = {
    summary: c.summary,
    kind: FOLDER_KIND[c.folder],
    area: c.daily ? [opts.area] : opts.area
  };
  if (c.topic) {
    fields.topics = [c.topic.slug];
    fields.topic_reason = c.topic.reason;
  }
  fields.status = c.status;
  fields.created = c.created;
  fields.updated = c.updated;
  if (!c.daily) fields.session = c.session;
  if (c.status === "superseded" && c.supersededRaw) {
    const target = c.supersededRaw.replace(/^\[\[|\]\]$/g, "").replace(/\.md$/, "");
    fields.superseded_by = resolve(target) ? `${resolve(target)}.md` : c.supersededRaw;
  }
  if (c.status === "archived") fields.archive_reason = statusFor(c.folder, c.rawStatus, false).archiveReason;
  fields.migrated_from = label2;
  fields.migrated_path = c.item.file.rel;
  fields.migrated_source = opts.source.root;
  fields.migrated_hash = c.item.file.hash;
  if (c.rawStatus !== void 0 && c.rawStatus !== c.status) fields.legacy_status = c.rawStatus;
  if (c.supersededRaw !== void 0 && !flexible) fields.legacy_superseded_by = c.supersededRaw;
  if (c.data.project !== void 0 && (c.rawProject === void 0 || slugify(c.rawProject) !== c.rawProject)) fields.legacy_project = c.data.project;
  const used = new Set(CONSUMED);
  if (c.folder === "sessions") used.add("session");
  for (const [k, v] of Object.entries(c.data)) {
    if (used.has(k)) continue;
    if (k === "summary" && singleLine(v) !== void 0) continue;
    fields[`legacy_${k}`] = link(v);
  }
  const trimmed = c.body.replace(/^\s*\n/, "");
  const body = c.daily ? `# ${c.name}

## ${capitalise(opts.area)}

${demoteHeadings(rewriteLinks(trimmed, resolve))}` : rewriteLinks(c.body, resolve);
  return { fields, body: body.endsWith("\n") ? body : `${body}
` };
}

// src/migrate/brief.ts
function listUnfiled(root, dir, out) {
  for (const e of fs28.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
    const abs = path25.join(dir, e.name);
    if (e.isDirectory()) listUnfiled(root, abs, out);
    else if (e.isFile()) out.push(path25.relative(root, abs).split(path25.sep).join("/"));
  }
}
function writeBrief(paths, currentLabel) {
  const root = path25.join(paths.store, UNFILED_DIR);
  const files = [];
  listUnfiled(root, root, files);
  const labels = new Map(readLogs(paths).rows.map((r) => [r.dest, r.label]));
  const lines = files.map((rel) => {
    let type = "none";
    if (rel.endsWith(".md")) {
      const data = parseNote(fs28.readFileSync(path25.join(root, rel), "utf8")).data;
      if (data.type !== void 0) type = String(data.type);
    }
    const label2 = labels.get(`${UNFILED_DIR}/${rel}`) ?? currentLabel;
    return `- \`${rel}\` (earlier type: ${type}; migrated_from: ${label2})`;
  });
  const text = `# Filing brief: notes brought in from an earlier store

job:curate

\`superbrain migrate\` filed the notes it could file by rule. The files listed below it could not file by rule. They
are copies in \`.machine/migration/unfiled/\`, under the folders they had before. Each one needs your judgement:
which kind it is, which area, which topic, or that it is not worth keeping as a note.

Hand this page to the Librarian as the brief, with today's date and the session id added.

## What to do

1. Read your charter, then the README of every kind folder you are about to write in, and the register of the area
   you file into.
2. Take the files below in order, at most 50 in one job. Name the rest in your hand-back.
3. For each file, first look for a note in the store whose \`migrated_path\` is the file's path below. If there is
   one, the file is already filed: go on to the next.
4. Read the whole file. Decide what it is: a decision, a lesson, a project, a person, research, a to-do, or none of
   these.
   - A preference, a capture or a map is rarely one note. Split it into one note per memory, as the charter says.
   - A file that holds nothing a later session would need (an index, an empty stub, a list of links) is not filed.
   - A file that is not Markdown notes at all is not filed.
5. For a memory worth keeping, follow the charter: dedupe against the catalogue first, then write the note in its
   kind's folder, with the fields and the name that folder's README gives. Take its topic from the area's register.
   The general topic \`migrated-notes\` is for a note that fits no other topic; do not add topics of your own to file
   these notes.
6. Every note you write from one of these files carries two extra fields after the base fields: \`migrated_from\`,
   with the value given beside the file below, and \`migrated_path\`, with the file's path below. Copy both exactly.
7. Do not edit, move or delete anything under \`.machine/migration/\`. The copies stay until the user is content.
8. In your hand-back list each file you filed with the notes it became, and each file you did not file with one
   line on why.

## Files to file (${files.length})

${lines.join("\n")}
`;
  atomicWrite(path25.join(paths.machine, "migration", "filing-brief.md"), text);
}

// src/migrate/report.ts
var RULES = [
  "area: the --area value, else the store's first area",
  "summary: the note's own summary when it has one, else its first heading, else its first sentence, cut to 200 characters on a word boundary",
  "topics: the earlier project field, as a topic; a project topic with the project's note as its hub when that note is migrated, else a general topic. A note with no project takes the general topic migrated-notes; people and dailies take none",
  "session: the note's own session id when it has one, else migration-from-superbrain-0.x",
  "created and updated: the note's own dates, else the date in its file name, else the file's modification date",
  "status: active stays; paused and done become active with the old value kept in legacy_status; archived stays archived with an archive_reason for decisions and lessons, and becomes active with legacy_status for the other kinds; a superseded_by makes a decision or lesson superseded",
  "every other earlier field is kept as legacy_<field>; nothing is dropped",
  "names: no date and no id; a collision takes the project's word, else -2"
];
function countItems(items) {
  const c = { read: items.length, migrated: 0, unfiled: 0, already: 0, skipped: 0 };
  for (const i of items) c[i.fate === "migrate" ? "migrated" : i.fate]++;
  return c;
}
var totalsLine = (c) => `files read: ${c.read} = ${c.migrated} migrated + ${c.unfiled} unfiled + ${c.already} already migrated + ${c.skipped} skipped`;
function groups(items) {
  const byType = /* @__PURE__ */ new Map();
  for (const i of items) byType.set(i.legacyType, [...byType.get(i.legacyType) ?? [], i]);
  const lines = [];
  for (const [type, list] of [...byType].sort((a, b) => a[0] < b[0] ? -1 : 1)) {
    const parts = [];
    const folders = [...new Set(list.filter((i) => i.fate === "migrate").map((i) => `${i.dest.split("/")[0]}/`))];
    const n = (f) => list.filter((i) => i.fate === f).length;
    if (n("migrate")) parts.push(`${n("migrate")} migrated to ${folders.join(", ")}`);
    if (n("unfiled")) parts.push(`${n("unfiled")} left for the Librarian in .machine/migration/unfiled/`);
    if (n("already")) parts.push(`${n("already")} already migrated`);
    if (n("skipped")) parts.push(`${n("skipped")} skipped`);
    lines.push(`  ${type.padEnd(12)} ${list.length} found: ${parts.join("; ")}`);
  }
  return lines;
}
function formatReport2(plan2, store, apply) {
  const c = countItems(plan2.items);
  const out = [];
  out.push(apply ? "migrate: applying" : "migrate: dry run (nothing is written; pass --apply to write)");
  out.push(`source: ${plan2.source.display} (${plan2.source.legacy ? "a SuperBrain 0.x vault" : "a folder of Markdown"}; opened read-only)`);
  out.push(`destination: ${store}`);
  out.push(`area: ${plan2.area}`);
  out.push(totalsLine(c));
  if (plan2.source.ignored > 0) out.push(`other files not read: ${plan2.source.ignored}`);
  out.push("", "by earlier type:", ...groups(plan2.items));
  const renames = plan2.items.filter((i) => i.rename);
  out.push("", `name changes: ${renames.length}`);
  for (const i of renames) out.push(`  ${i.file.rel} -> ${i.rename}${/\d{4}-\d{2}-\d{2}/.test(i.file.rel) ? " (the date stays in created)" : ""}`);
  const collisions = plan2.items.filter((i) => i.collision);
  out.push("", `collisions: ${collisions.length}`);
  for (const i of collisions) out.push(`  ${i.file.rel}: ${i.collision}`);
  out.push("", `topics to add to the ${plan2.area} register: ${plan2.topics.length}`);
  for (const t of plan2.topics) out.push(`  ${t.slug} (${t.type}${t.hub ? `, hub ${t.hub}` : ""})`);
  const changed = plan2.items.filter((i) => i.changed);
  out.push("", `changed since an earlier run: ${changed.length}`);
  for (const i of changed) out.push(`  ${i.file.rel}: ${i.changed}; treated as new work (${i.fate === "migrate" ? i.dest : `copied to ${i.dest}`})`);
  const oldRule = plan2.items.filter((i) => i.oldRule);
  out.push("", `matched by path alone: ${oldRule.length}`);
  for (const i of oldRule) out.push(`  ${i.file.rel}: migrated before content hashes were kept, counted as already migrated by the earlier rule`);
  const left = plan2.items.filter((i) => i.fate === "unfiled");
  out.push("", `left for the Librarian: ${left.length}`);
  for (const i of left) out.push(`  ${i.file.rel}: ${i.reason}`);
  const skipped = plan2.items.filter((i) => i.fate === "skipped");
  out.push("", `skipped and counted: ${skipped.length}`);
  for (const i of skipped) out.push(`  ${i.file.rel}: ${i.reason}`);
  out.push("", "fields the earlier notes lacked are filled by these rules:", ...RULES.map((r) => `  ${r}`));
  return `${out.join("\n")}
`;
}

// src/migrate/apply.ts
function topicEntry(t, today) {
  const lines = [`## ${t.slug}`, `topic_type: ${t.type}`];
  if (t.hub) lines.push(`hub: ${t.hub}`);
  lines.push(`description: ${t.description}`, "borders: none", "aliases: none", "status: live", `decided: ${today}`, `reason: ${t.reason}`);
  return `${lines.join("\n")}
`;
}
function applyPlan(paths, plan2, today) {
  const migrate2 = plan2.items.filter((i) => i.fate === "migrate");
  const unfiled = plan2.items.filter((i) => i.fate === "unfiled");
  if (migrate2.length === 0 && unfiled.length === 0) return { migrated: 0, unfiled: 0, log: null, brief: false };
  if (plan2.topics.length > 0) {
    const file = registerFile(paths, plan2.area);
    const prior = fs29.existsSync(file) ? fs29.readFileSync(file, "utf8") : `# Topics: ${plan2.area}
`;
    const sep = prior.endsWith("\n") ? "\n" : "\n\n";
    atomicWrite(file, `${prior}${sep}${plan2.topics.map((t) => topicEntry(t, today)).join("\n")}`);
  }
  const ids = migrate2.length > 0 ? mintIds(paths, migrate2.length) : [];
  migrate2.forEach((item, n) => {
    const note = item.note;
    atomicWrite(path26.join(paths.store, item.dest), stringifyNote({ id: ids[n], ...note.fields }, note.body));
  });
  for (const item of unfiled) atomicWrite(path26.join(paths.store, item.dest), fs29.readFileSync(item.file.abs));
  const rows = plan2.items.filter((i) => i.fate === "migrate" || i.fate === "unfiled" || i.fate === "skipped").map((i) => i.fate === "skipped" ? `- \`${i.file.rel}\` -> skipped (${i.reason})` : `- \`${i.file.rel}\` -> \`${i.dest}\`${i.fate === "unfiled" ? ` (${i.reason})` : ""}`);
  const counts = countItems(plan2.items);
  const changed = plan2.items.filter((i) => i.changed).map((i) => `changed since an earlier run: \`${i.file.rel}\` -> \`${i.dest}\``);
  const oldRule = plan2.items.filter((i) => i.oldRule).map((i) => `matched by path alone, no hash recorded: \`${i.file.rel}\``);
  const extra = [...changed, ...oldRule];
  const text = [
    `# Migration ${today}`,
    "",
    `source: ${plan2.source.display}`,
    `source-root: ${plan2.source.root}`,
    `label: ${plan2.label}`,
    `area: ${plan2.area}`,
    totalsLine(counts),
    "",
    "Fields the earlier notes lacked were filled by these rules:",
    ...RULES.map((r) => `- ${r}`),
    "",
    "## Where every source file went",
    "",
    ...rows,
    "",
    ...extra.length > 0 ? [...extra, ""] : []
  ].join("\n");
  const log = writeLog(paths, today, text);
  if (unfiled.length > 0) writeBrief(paths, plan2.label);
  return { migrated: migrate2.length, unfiled: unfiled.length, log, brief: unfiled.length > 0 };
}

// src/commands/migrate.ts
var migrate = {
  name: "migrate",
  summary: "import an existing brain",
  usage: "superbrain migrate [--from <path>] [--area <area>] [--apply]",
  options: { from: { type: "string" }, area: { type: "string" }, apply: { type: "boolean" } },
  run(ctx) {
    const missing = requireStore(ctx);
    if (missing) return missing;
    const config = readStoreConfig(ctx.paths);
    const area = typeof ctx.values.area === "string" ? ctx.values.area : config.areas[0];
    if (!config.areas.includes(area)) {
      ctx.err(`superbrain migrate: unknown area "${area}"; configured areas are ${config.areas.join(", ")}.
`);
      return 1;
    }
    const from = typeof ctx.values.from === "string" ? path27.resolve(ctx.cwd, ctx.values.from) : defaultSource(ctx.paths);
    if (!from) {
      ctx.err(`superbrain migrate: no source. Pass --from <path>; no vault was found through ${path27.join(ctx.paths.home, "vault-path")} or ${path27.join(ctx.paths.home, "vault")}.
`);
      return 1;
    }
    const opened = openSource(from, ctx.paths.store);
    if (!opened.ok) {
      ctx.err(opened.error);
      return 1;
    }
    const apply = ctx.values.apply === true;
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const plan2 = planMigration({ paths: ctx.paths, source: opened.source, area, areas: config.areas, today });
    ctx.out(formatReport2(plan2, ctx.paths.store, apply));
    if (!apply) return 0;
    const done = applyPlan(ctx.paths, plan2, today);
    if (done.log === null) {
      ctx.out("\nnothing to migrate\n");
      return 0;
    }
    ctx.out(`
wrote ${done.migrated} notes and copied ${done.unfiled} to .machine/migration/unfiled/
log: ${done.log}
`);
    if (done.brief) ctx.out("brief for the Librarian: .machine/migration/filing-brief.md\n");
    const report = lintStore(ctx.paths);
    ctx.out(`lint: ${report.errors} errors, ${report.warnings} warnings in ${report.notes} notes
`);
    if (report.errors > 0) ctx.out(formatReport(report));
    ctx.out("run `superbrain finalise` to rebuild the catalogue and commit\n");
    return report.errors > 0 ? 1 : 0;
  }
};

// src/commands/recall.ts
import fs31 from "node:fs";

// src/session/recall.ts
import fs30 from "node:fs";
var STOPWORDS = new Set(
  "a an and are as at be but by can did do does for from had has have how i if in is it its me my of on or our so than that the their then there these they this to us was we were what when where which who why will with you your about after again also any been before could into just more not now only other should some such than them those very would many much get got ever up down out off over".split(" ")
);
var KIND_WORDS = {
  decision: "decision",
  decisions: "decision",
  decide: "decision",
  decided: "decision",
  lesson: "lesson",
  lessons: "lesson",
  learned: "lesson",
  learnt: "lesson",
  todo: "todo",
  todos: "todo",
  task: "todo",
  tasks: "todo",
  research: "research",
  researched: "research",
  project: "project",
  projects: "project",
  person: "person",
  people: "person",
  session: "session",
  sessions: "session"
};
var WEIGHT = { title: 3, cue: 2, summary: 1 };
var KIND_BONUS = 2;
var MAX_HITS = 5;
function parseCatalogue(text) {
  const rows = [];
  for (const line of text.split("\n")) {
    if (line === "" || line.startsWith("#")) continue;
    const head = /^(\S+) (\S+) (.*)$/.exec(line);
    if (!head) continue;
    const fields = head[3].split(" | ");
    if (fields.length < 5) continue;
    const [updated, status, area, kind] = [fields.pop(), fields.pop(), fields.pop(), fields.pop()];
    const cues = fields.length > 2 && fields[fields.length - 1].startsWith("cues: ") ? fields.pop().slice(6).split("; ") : [];
    const [title2, ...rest] = fields;
    rows.push({ id: head[1], rel: head[2], title: title2, summary: rest.join(" | "), cues, kind, area, status, updated });
  }
  return rows;
}
function stem(word) {
  if (word.length <= 3) return word;
  let w = word.replace(/ies$/, "y");
  for (const suffix of ["ing", "ed", "es", "s"]) {
    if (!w.endsWith(suffix) || w.length - suffix.length < 3) continue;
    if (suffix === "s" && w.endsWith("ss")) break;
    w = w.slice(0, -suffix.length);
    break;
  }
  return w.length > 3 ? w.replace(/e$/, "") : w;
}
var rawWords = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
function terms(text) {
  return rawWords(text).filter((w) => w.length >= 2 && !STOPWORDS.has(w)).map(stem);
}
function keywords(question) {
  return [...new Set(terms(question))];
}
var pairs = (seq) => new Set(seq.slice(1).map((w, i) => `${seq[i]} ${w}`));
function field(weight, texts) {
  const seqs = texts.map(terms);
  return { weight, words: new Set(seqs.flat()), pairs: new Set(seqs.flatMap((s) => [...pairs(s)])) };
}
function score(words2, phrase, row) {
  const fields = [field(WEIGHT.title, [row.title]), field(WEIGHT.cue, row.cues), field(WEIGHT.summary, [row.summary])];
  let total = 0;
  for (const f of fields) {
    for (const w of words2) if (f.words.has(w)) total += f.weight;
    for (const p of phrase) if (f.pairs.has(p)) total += f.weight;
  }
  return total;
}
function catalogueIsStale(p) {
  let built;
  try {
    built = fs30.statSync(p.catalogue);
  } catch {
    return true;
  }
  if (!built.isFile()) return true;
  const notes = listNotes(p.store);
  if (notes.some((n) => fs30.statSync(n.abs).mtimeMs > built.mtimeMs)) return true;
  const text = fs30.readFileSync(p.catalogue, "utf8").split("\n");
  if (text[0] !== CATALOGUE_HEADER) return true;
  return text.filter((l) => l !== "" && !l.startsWith("#")).length !== notes.length;
}
function loadCatalogue(p) {
  if (catalogueIsStale(p)) writeCatalogue(p);
  return parseCatalogue(fs30.readFileSync(p.catalogue, "utf8"));
}
function mark(p, row) {
  let data = {};
  try {
    data = parseNote(fs30.readFileSync(`${p.store}/${row.rel}`, "utf8")).data;
  } catch {
    return "";
  }
  if (row.status === "superseded") return ` [superseded by ${String(data.superseded_by ?? "an unnamed note")}]`;
  if (row.status === "archived") return ` [archived: ${String(data.archive_reason ?? "no reason recorded")}]`;
  if (row.kind === "todo" && (data.state === "done" || data.state === "dropped")) return ` [${String(data.state)}]`;
  return "";
}
function search(p, rows, question, area) {
  const words2 = keywords(question);
  const phrase = [...pairs(terms(question))];
  const raw = rawWords(question);
  const kinds = new Set(raw.map((w) => KIND_WORDS[w]).filter(Boolean));
  const preferred = area ?? readStoreConfig(p)?.areas.find((a) => raw.includes(a.toLowerCase()));
  const inArea = (row) => preferred && row.area.split(",").includes(preferred) ? 1 : 0;
  const scored = rows.map((row) => ({ row, score: score(words2, phrase, row) })).filter((s) => s.score > 0).map((s) => ({ ...s, score: s.score + (kinds.has(s.row.kind) ? KIND_BONUS : 0) })).sort((a, b) => inArea(b.row) - inArea(a.row) || b.score - a.score || (a.row.updated < b.row.updated ? 1 : a.row.updated > b.row.updated ? -1 : 0) || (a.row.rel < b.row.rel ? -1 : 1));
  return scored.slice(0, MAX_HITS).map(({ row }) => `${row.id} ${row.rel} ${row.title} | ${row.summary}${mark(p, row)}`);
}

// src/commands/recall.ts
var FOOTER = "(a keyword pass over titles, cues and summaries; the Librarian's recall job reads the notes and picks by meaning)";
var recall = {
  name: "recall",
  summary: "answer a question from the catalogue",
  usage: 'superbrain recall "<question>" [--area a]',
  options: { area: { type: "string" } },
  lenient: true,
  run(ctx) {
    try {
      if (!readStoreConfig(ctx.paths) || !fs31.existsSync(ctx.paths.store)) {
        throw new Error(`no store at ${ctx.paths.store}; run \`superbrain init\` first`);
      }
      const question = ctx.positionals.join(" ").trim();
      if (question === "") throw new Error('no question given; usage: superbrain recall "<question>" [--area a]');
      const hits = search(ctx.paths, loadCatalogue(ctx.paths), question, str(ctx.values.area));
      ctx.out(`${hits.length > 0 ? hits.join("\n") : "nothing held"}
${FOOTER}
`);
      return 0;
    } catch (e) {
      ctx.err(`recall: ${e.message}
`);
      return 1;
    }
  }
};

// src/commands/session.ts
import { randomUUID } from "node:crypto";
import path30 from "node:path";

// src/session/weeding.ts
import fs32 from "node:fs";
import path28 from "node:path";
var KINDS = ["broken link", "too long", "superseded without a successor", "retired topic", "duplicate title"];
var FLAG_THRESHOLD = 20;
var STALE_DAYS = 30;
var DAY_MS = 864e5;
var UNDATED_FOLDERS = /* @__PURE__ */ new Set(["daily", "weekly", "monthly"]);
var oneLine3 = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
function proseOf(body) {
  let fenced = false;
  const kept = [];
  for (const line of body.split("\n")) {
    if (/^```/.test(line)) fenced = !fenced;
    else if (!fenced) kept.push(line.replace(/`[^`]*`/g, ""));
  }
  return kept.join("\n");
}
function wikiTargets(body) {
  const out = [];
  for (const m of proseOf(body).matchAll(/\[\[([^\]]+)\]\]/g)) {
    const target = m[1].split("|")[0].split("#")[0].trim().replace(/\.md$/, "");
    if (target !== "" && !out.includes(target)) out.push(target);
  }
  return out;
}
function weedingFile(p) {
  return path28.join(p.machine, "weeding.md");
}
function lastPassDate(p) {
  let text;
  try {
    text = fs32.readFileSync(path28.join(p.machine, "meta", "weeding-log.md"), "utf8");
  } catch {
    return void 0;
  }
  const dates = [...text.matchAll(/^- (\d{4}-\d{2}-\d{2}):/gm)].map((m) => m[1]);
  return dates.sort().pop();
}
function findWeeding(p, today) {
  const notes = listNotes(p.store).map((n) => ({ ...n, text: fs32.readFileSync(n.abs, "utf8") }));
  const parsed = notes.map((n) => ({ ...n, note: parseNote(n.text) }));
  const exists = (target) => {
    if (target.includes("/")) return fs32.existsSync(path28.join(p.store, `${target}.md`));
    return KIND_FOLDERS.some((f) => fs32.existsSync(path28.join(p.store, f, `${target}.md`)));
  };
  const ids = new Set(parsed.map((n) => oneLine3(n.note.data.id)).filter(Boolean));
  const areas = readStoreConfig(p)?.areas ?? [];
  const registers = loadRegisters(p, areas);
  const flags = [];
  const flag = (kind, line) => flags.push({ kind, line: `- ${line}` });
  const titles = /* @__PURE__ */ new Map();
  for (const n of parsed) {
    for (const target of wikiTargets(n.note.body)) {
      if (!exists(target)) flag("broken link", `${n.rel}: links to [[${target}]], which does not exist`);
    }
    const lineCount = n.text.split("\n").length;
    if (lineCount > FLAG_LINES) flag("too long", `${n.rel}: ${lineCount} lines, past ${FLAG_LINES}`);
    const data = n.note.data;
    if (oneLine3(data.status) === "superseded") {
      const by = oneLine3(data.superseded_by);
      const target = by.replace(/^\[\[|\]\]$/g, "").replace(/\.md$/, "");
      if (by === "") flag("superseded without a successor", `${n.rel}: superseded, with no superseded_by`);
      else if (!(/^m-\d+$/.test(target) ? ids.has(target) : exists(target))) flag("superseded without a successor", `${n.rel}: superseded_by "${by}" points at no note`);
    }
    if (oneLine3(data.status) === "active" && !Array.isArray(data.area) && Array.isArray(data.topics)) {
      const register = registers.get(oneLine3(data.area));
      for (const t of data.topics.map(String)) {
        if (register?.find((e) => e.slug === t)?.fields.status === "retired") flag("retired topic", `${n.rel}: topic "${t}" is retired in the ${oneLine3(data.area)} register`);
      }
    }
    const folder = n.rel.split("/")[0];
    if (!UNDATED_FOLDERS.has(folder)) {
      const heading = /^#\s+(.+?)\s*$/m.exec(n.note.body);
      const key = `${folder}
${oneLine3(heading?.[1] ?? n.rel).toLowerCase()}`;
      titles.set(key, [...titles.get(key) ?? [], n.rel]);
    }
  }
  for (const [key, rels] of titles) {
    if (rels.length > 1) flag("duplicate title", `${rels.join(", ")}: the same title "${key.split("\n")[1]}"`);
  }
  flags.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.line < b.line ? -1 : 1));
  const counts = /* @__PURE__ */ new Map();
  for (const f of flags) counts.set(f.kind, (counts.get(f.kind) ?? 0) + 1);
  const created = parsed.map((n) => oneLine3(n.note.data.created).slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const since = lastPassDate(p) ?? created[0];
  const stale = since !== void 0 && (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${since}T00:00:00Z`)) / DAY_MS > STALE_DAYS;
  return { flags, counts, due: flags.length > FLAG_THRESHOLD || flags.length > 0 && stale };
}
var WEEDING_DUE_LINE = "weeding due: run job:curate for a weeding pass, listed in .machine/weeding.md";
var plural = (n) => `${n} ${n === 1 ? "flag" : "flags"}`;
function writeWeeding(p, result) {
  const header = "# Weeding list (derived from the notes; rebuilt by `superbrain weeding`, never edit by hand)";
  const body = KINDS.filter((k) => result.counts.has(k)).map((k) => `
## ${k}
${result.flags.filter((f) => f.kind === k).map((f) => f.line).join("\n")}
`).join("");
  atomicWrite(weedingFile(p), `${header}

${plural(result.flags.length)}
${body}`);
}

// src/session/notes.ts
import fs33 from "node:fs";
import path29 from "node:path";
var SECTIONS = ["TLDR", "Goal", FACTS_SECTION, "Struggles", "Decided and rejected", "Accepted solution", "Owed", "For later", "Refs", "Written to memory"];
var DEFAULT_LABEL = "untitled-session";
var UNTITLED = "Untitled session";
var LIVE_WINDOW_HOURS = 12;
var UNCLOSED_LINE = "The session ended without a close and nothing was recorded for it.";
var lockDir2 = (p) => path29.join(p.machine, "locks", "sessions");
var sessionsDir = (p) => path29.join(p.store, "sessions");
function listSessions(p) {
  let entries;
  try {
    entries = fs33.readdirSync(sessionsDir(p));
  } catch {
    return [];
  }
  const out = [];
  for (const file of entries.sort()) {
    if (!file.endsWith(".md") || file === "README.md" || file.startsWith(".")) continue;
    const abs = path29.join(sessionsDir(p), file);
    const note = parseNote(fs33.readFileSync(abs, "utf8"));
    if (note.data.session === void 0 || note.data.session === null) continue;
    const name = file.replace(/\.md$/, "");
    out.push({
      rel: `sessions/${file}`,
      abs,
      name,
      id: String(note.data.session),
      outcome: String(note.data.outcome ?? ""),
      created: String(note.data.created ?? ""),
      body: note.body
    });
  }
  return out;
}
function findSession(p, id) {
  return listSessions(p).find((s) => s.id === id);
}
function nameFromLabel(label2, suffix = "") {
  let slug = label2.toLowerCase().replace(/\d{4}-\d{2}-\d{2}/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  slug = slug.replace(/^m-\d+(-|$)/, "").replace(/^-+/, "");
  if (slug === "") slug = DEFAULT_LABEL;
  const room = MAX_NAME - suffix.length;
  if (slug.length > room) {
    const cut = slug.slice(0, room + 1).lastIndexOf("-");
    slug = cut > 0 ? slug.slice(0, cut) : slug.slice(0, room);
  }
  return `${slug}${suffix}`;
}
function freeName(p, label2, ignore) {
  const taken = new Set(fs33.existsSync(sessionsDir(p)) ? fs33.readdirSync(sessionsDir(p)) : []);
  for (let n = 1; ; n++) {
    const name = nameFromLabel(label2, n === 1 ? "" : `-${n}`);
    if (name === ignore || !taken.has(`${name}.md`)) return name;
  }
}
var cleanLabel = (label2) => label2.replace(/\s+/g, " ").trim().slice(0, MAX_SUMMARY);
function openSession(p, id, label2, today) {
  return withLock(lockDir2(p), () => {
    const existing = findSession(p, id);
    if (existing) return existing;
    const summary = cleanLabel(label2 ?? "") || UNTITLED;
    const config = readStoreConfig(p);
    const fields = { summary, kind: "session" };
    if (config?.owner) fields.owner = config.owner;
    Object.assign(fields, { area: config?.areas[0] ?? "personal", status: "active", created: today, updated: today, session: id, outcome: "open" });
    const body = `# ${summary}

${SECTIONS.map((s) => `## ${s}
`).join("\n")}`;
    const name = freeName(p, label2 ? summary : "");
    fs33.mkdirSync(sessionsDir(p), { recursive: true });
    atomicWrite(path29.join(sessionsDir(p), `${name}.md`), stringifyNote(fields, body));
    return findSession(p, id);
  });
}
function rename(current, summary, text, today, p) {
  text = setField(setField(text, "summary", summary), "updated", today);
  text = text.replace(/^# .*$/m, () => `# ${summary}`);
  const name = freeName(p, summary, current.name);
  const target = path29.join(sessionsDir(p), `${name}.md`);
  atomicWrite(target, text);
  if (target !== current.abs) fs33.rmSync(current.abs);
}
function relabelSession(p, id, label2, today) {
  return withLock(lockDir2(p), () => {
    const current = findSession(p, id);
    if (!current) throw new Error(`no session note for "${id}"`);
    if (current.outcome !== "open") throw new Error(`session "${id}" is already closed (outcome ${current.outcome}); a closed note is not renamed`);
    const summary = cleanLabel(label2);
    if (summary === "") throw new Error("the label is empty");
    rename(current, summary, fs33.readFileSync(current.abs, "utf8"), today, p);
    return findSession(p, id);
  });
}
function isStale2(created, now) {
  const opened = Date.parse(`${created}T00:00:00Z`);
  return !Number.isNaN(opened) && now.getTime() - (opened + 24 * 36e5) >= LIVE_WINDOW_HOURS * 36e5;
}
function titleFromStore(p, id) {
  const found = [];
  for (const n of listNotes(p.store)) {
    if (n.rel.startsWith("sessions/")) continue;
    const note = parseNote(fs33.readFileSync(n.abs, "utf8"));
    if (String(note.data.session ?? "") !== id) continue;
    const heading = /^#\s+(.+?)\s*$/m.exec(note.body);
    const title2 = cleanLabel(heading?.[1] ?? String(note.data.summary ?? ""));
    if (title2 !== "") found.push({ created: String(note.data.created ?? ""), rel: n.rel, title: title2 });
  }
  found.sort((a, b) => a.created + a.rel < b.created + b.rel ? -1 : 1);
  return found[0]?.title;
}
function closeStaleSessions(p, exceptId, today, now = /* @__PURE__ */ new Date()) {
  return withLock(lockDir2(p), () => {
    const stale = listSessions(p).filter((s) => s.outcome === "open" && s.id !== exceptId && isStale2(s.created, now));
    for (const s of stale) {
      let text = fs33.readFileSync(s.abs, "utf8");
      text = setField(setField(text, "outcome", "ended unclosed"), "updated", today);
      text = text.replace(/^## TLDR\n/m, () => `## TLDR
${UNCLOSED_LINE}
`);
      text = text.replace(new RegExp(`^## ${FACTS_SECTION}\\n\\n(?=## )`, "m"), "");
      const summary = /^summary: (.*)$/m.exec(text)?.[1];
      const title2 = summary === UNTITLED ? titleFromStore(p, s.id) : void 0;
      if (title2) rename(s, title2, text, today, p);
      else atomicWrite(s.abs, text);
    }
    return stale.length;
  });
}
function sectionContent(body) {
  const out = /* @__PURE__ */ new Map();
  let current = null;
  let fenced = false;
  for (const line of body.split("\n")) {
    if (/^```/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^##\s+(.+?)\s*$/.exec(line);
    if (heading) {
      current = [];
      out.set(heading[1], current);
    } else if (current) current.push(line);
  }
  return new Map([...out].map(([k, v]) => [k, v.join("\n").trim()]));
}
function closeProblems(p, session2) {
  const problems = [];
  if (session2.outcome === "open" || session2.outcome === "") problems.push(`${session2.rel}: the outcome is still open`);
  const sections = sectionContent(session2.body);
  for (const title2 of SECTIONS) {
    const text = sections.get(title2);
    if (text === void 0) problems.push(`${session2.rel}: section ${title2} is missing`);
    else if (text === "" || /^none\.?$/i.test(text)) problems.push(`${session2.rel}: section ${title2} is empty`);
  }
  const dailyRel = `daily/${session2.created.slice(0, 10)}.md`;
  const link = `[[sessions/${session2.name}]]`;
  let daily = "";
  try {
    daily = fs33.readFileSync(path29.join(p.store, dailyRel), "utf8");
  } catch {
    problems.push(`${dailyRel}: the day's daily does not exist, so it has no line for ${session2.rel.replace(/\.md$/, "")}`);
    return problems;
  }
  if (!daily.includes(link)) problems.push(`${dailyRel}: no line for ${session2.rel.replace(/\.md$/, "")}`);
  return problems;
}

// src/commands/session.ts
var USAGE = "superbrain session open [--id <id>] [--label <text>] | label <text> [--id <id>] | close-check [--id <id>]";
async function resolveId(ctx, generate) {
  const given = str(ctx.values.id);
  if (given) return given;
  const fromStdin = sessionIdFromJson(await readStdinIfPiped(ctx));
  if (fromStdin) return fromStdin;
  return generate ? randomUUID() : void 0;
}
var where = (s, ctx) => path30.join(ctx.paths.store, s.rel);
async function open(ctx) {
  const id = await resolveId(ctx, true);
  const isNew = !findSession(ctx.paths, id);
  const note = openSession(ctx.paths, id, str(ctx.values.label), todayUtc());
  ctx.out(`session ${id} ${where(note, ctx)}
`);
  const closed = isNew ? closeStaleSessions(ctx.paths, id, todayUtc()) : 0;
  if (closed > 0) ctx.out(`${closed} earlier ${closed === 1 ? "session was" : "sessions were"} closed as ended unclosed
`);
  ctx.out(`${buildDigest(ctx.paths, { days: 7 })}
`);
  const weeding2 = findWeeding(ctx.paths, todayUtc());
  if (weeding2.due) {
    writeWeeding(ctx.paths, weeding2);
    ctx.out(`${WEEDING_DUE_LINE}
`);
  }
  return 0;
}
async function label(ctx) {
  const text = ctx.positionals.slice(1).join(" ");
  const id = await resolveId(ctx, false);
  if (!id) throw new Error("no session id: pass --id <id>");
  const note = relabelSession(ctx.paths, id, text, todayUtc());
  ctx.out(`session ${id} ${where(note, ctx)}
`);
  return 0;
}
async function closeCheck(ctx) {
  const id = await resolveId(ctx, false);
  if (!id) throw new Error("no session id: pass --id <id>");
  const note = findSession(ctx.paths, id);
  if (!note) throw new Error(`no session note for "${id}"`);
  const problems = closeProblems(ctx.paths, note);
  if (problems.length > 0) {
    ctx.err(`${problems.map((m) => `session close-check: ${m}`).join("\n")}
`);
    return 1;
  }
  ctx.out(`session ${id} is closed: ${note.rel}
`);
  return 0;
}
var session = {
  name: "session",
  summary: "open a session or check it can close",
  usage: USAGE,
  options: { id: { type: "string" }, label: { type: "string" } },
  lenient: true,
  async run(ctx) {
    const sub = ctx.positionals[0];
    const handler = (/* @__PURE__ */ new Map([["open", open], ["label", label], ["close-check", closeCheck]])).get(sub);
    if (!handler) {
      ctx.err(`superbrain session: expected open, label or close-check.
${USAGE}
`);
      return 1;
    }
    const err = requireStore(ctx);
    if (err) return err;
    try {
      return await handler(ctx);
    } catch (e) {
      ctx.err(`superbrain session ${sub}: ${e.message}
`);
      return 1;
    }
  }
};

// src/commands/uninstall.ts
import fs34 from "node:fs";
import path31 from "node:path";
function uninstallNow(ctx) {
  const dryRun = ctx.values["dry-run"] === true;
  const scope = ctx.values.scope ?? "user";
  if (scope !== "user" && scope !== "project") {
    ctx.err(`superbrain uninstall: --scope must be user or project, got "${scope}".
`);
    return 1;
  }
  const actx = { scope, paths: ctx.paths, userHome: ctx.paths.userHome, projectDir: ctx.cwd, env: ctx.env, dryRun, held: { keep: /* @__PURE__ */ new Set(), files: /* @__PURE__ */ new Set() }, out: ctx.out, err: ctx.err };
  const only = typeof ctx.values.harness === "string" ? ctx.values.harness : void 0;
  if (only && !findAdapter(only) && !readManifest(ctx.paths).entries.some((e) => e.harness === only)) {
    ctx.err(`superbrain uninstall: nothing is recorded for "${only}".
`);
    return 1;
  }
  const targets2 = only ? adapters.filter((a) => a.id === only) : adapters;
  const removed = /* @__PURE__ */ new Set();
  if (!dryRun) {
    for (const a of targets2) if (a.implemented) for (const f of a.uninstall(actx)) removed.add(f);
  }
  const unread = [...actx.held?.files ?? []];
  const keep = [...actx.held?.keep ?? []];
  if (unread.length > 0) keep.push(...readManifest(ctx.paths).entries.filter((e) => e.harness === "core").map((e) => e.path));
  for (const f of removeRecorded(actx, only, { keep })) removed.add(f);
  if (!dryRun) {
    try {
      fs34.rmdirSync(path31.join(ctx.paths.home, "backups"));
    } catch {
    }
  }
  for (const f of removed) ctx.out(`${dryRun ? "would remove" : "removed"} ${f}
`);
  if (unread.length > 0) {
    ctx.out(`kept the hook scripts, the app and the manifest because ${unread.join(", ")} could not be read; repair it, then run superbrain uninstall again to finish the removal
`);
  } else if (!only && !dryRun) {
    fs34.rmSync(ctx.paths.appDir, { recursive: true, force: true });
    fs34.rmSync(ctx.paths.shim, { force: true });
    try {
      fs34.rmdirSync(ctx.paths.binDir);
    } catch {
    }
    if (readManifest(ctx.paths).entries.length === 0) fs34.rmSync(ctx.paths.installed, { force: true });
  }
  return 0;
}
var uninstall2 = {
  name: "uninstall",
  summary: "remove everything install wrote",
  usage: "superbrain uninstall [--harness <name>] [--scope user|project] [--dry-run]",
  options: { harness: { type: "string" }, scope: { type: "string" }, "dry-run": { type: "boolean" } },
  run(ctx) {
    const stray = rejectStrayArguments(ctx, "uninstall");
    if (stray !== 0) return stray;
    if (ctx.values["dry-run"] === true || !fs34.existsSync(ctx.paths.home)) return uninstallNow(ctx);
    return withLock(ctx.paths.installLock, () => uninstallNow(ctx), { timeoutMs: INSTALL_LOCK_WAIT_MS });
  }
};

// src/commands/version.ts
var version = {
  name: "version",
  summary: "print the version",
  usage: "superbrain version",
  options: {},
  run(ctx) {
    ctx.out(`${VERSION}
`);
    return 0;
  }
};

// src/commands/weeding.ts
var weeding = {
  name: "weeding",
  summary: "list notes due for review",
  usage: "superbrain weeding",
  options: {},
  lenient: true,
  run(ctx) {
    const err = requireStore(ctx);
    if (err) return err;
    try {
      const result = findWeeding(ctx.paths, todayUtc());
      writeWeeding(ctx.paths, result);
      ctx.out(`weeding: ${plural(result.flags.length)}
`);
      for (const kind of KINDS) if (result.counts.has(kind)) ctx.out(`  ${kind}: ${result.counts.get(kind)}
`);
      if (result.due) ctx.out(`${WEEDING_DUE_LINE}
`);
      return 0;
    } catch (e) {
      ctx.err(`superbrain weeding: ${e.message}
`);
      return 1;
    }
  }
};

// src/commands/index.ts
var commands = [
  init,
  install2,
  uninstall2,
  doctor,
  lint,
  gate,
  finalise,
  indexCommand,
  recall,
  digest,
  session,
  weeding,
  migrate,
  version
];

// src/cli.ts
function usage() {
  const width = Math.max(...commands.map((c) => c.name.length));
  const lines = commands.map((c) => `  ${c.name.padEnd(width)}  ${c.summary}`);
  return `superbrain: a plain-Markdown memory store and Librarian for coding agents

Commands:
${lines.join("\n")}

Run \`superbrain <command> --help\` for a command's usage.
`;
}
async function run(argv, io) {
  const [name, ...rest] = argv;
  if (name === void 0 || name === "--help" || name === "-h" || name === "help") {
    io.out(usage());
    return 0;
  }
  if (name === "--version" || name === "-v") return run(["version"], io);
  const command5 = commands.find((c) => c.name === name);
  if (!command5) {
    io.err(`superbrain: unknown command "${name}".

${usage()}`);
    return 1;
  }
  if (rest.includes("--help") || rest.includes("-h")) {
    io.out(`${command5.usage}
`);
    return 0;
  }
  try {
    const parsed = parseArgs({ args: rest, options: command5.options, allowPositionals: true, strict: !command5.lenient });
    return await command5.run({
      ...io,
      paths: resolvePaths(io.env),
      values: parsed.values,
      positionals: parsed.positionals
    });
  } catch (e) {
    io.err(`superbrain ${name}: ${e.message}
`);
    return 1;
  }
}

// src/main.ts
async function readStdin(waitMs) {
  const chunks = [];
  let timer;
  const silent = new Promise((resolve) => {
    if (waitMs !== void 0) timer = setTimeout(resolve, waitMs);
  });
  const reading = (async () => {
    for await (const c of process.stdin) {
      chunks.push(c);
      clearTimeout(timer);
    }
  })();
  await Promise.race([reading, silent]);
  clearTimeout(timer);
  process.stdin.destroy();
  return Buffer.concat(chunks).toString("utf8");
}
var readerGone = false;
process.stdout.on("error", (e) => {
  if (e.code !== "EPIPE") throw e;
  readerGone = true;
});
var code = await run(process.argv.slice(2), {
  env: process.env,
  cwd: process.cwd(),
  stdin: readStdin,
  out: (s) => process.stdout.write(s),
  err: (s) => process.stderr.write(s)
});
process.exitCode = code;
process.on("exit", () => {
  if (readerGone) process.exitCode = 0;
});
