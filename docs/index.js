/* Lin gRPC 0.2.11 — Theme, Language, Copy & Interactive Protocol Proof Block */
(() => {
  const root = document.documentElement;
  const isZh = root.dataset.defaultLang === "zh" || (root.lang || "").toLowerCase().startsWith("zh");
  const base = root.dataset.base || "./";
  const $ = (id) => document.getElementById(id);
  const qAll = (s, c = document) => c.querySelectorAll(s);

  let tmr = 0;
  const toast = (m) => { const el = $("toast"); if (!el) return; el.textContent = m; el.classList.add("show"); clearTimeout(tmr); tmr = setTimeout(() => el.classList.remove("show"), 1800); };
  async function copyText(t, b) {
    try { await navigator.clipboard.writeText(t); } catch {
      const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(a); a.select(); document.execCommand("copy"); a.remove();
    }
    if (b) { b.classList.add("copied"); setTimeout(() => b.classList.remove("copied"), 1500); }
    toast(isZh ? "已复制到剪贴板" : "Copied to clipboard");
  }
  const on = (el, fn) => el && el.addEventListener("click", fn);
  on($("themeBtn"), () => {
    const n = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = n; try { localStorage.setItem("lin-doc-theme", n); } catch {}
  });
  on($("langBtn"), () => { location.href = isZh ? base : base + "zh/"; });
  const menuBtn = $("menuBtn"), mainNav = $("mainNav");
  if (menuBtn && mainNav) {
    on(menuBtn, () => menuBtn.setAttribute("aria-expanded", String(mainNav.classList.toggle("open"))));
    qAll("a", mainNav).forEach((a) => on(a, () => { mainNav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }));
  }
  qAll("[data-copy]").forEach((b) => on(b, () => copyText(b.getAttribute("data-copy") || "", b)));

  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const kwRe = /\b(import|fun|let|var|if|else|for|match|return|defer|spawn|try|true|false)\b/g;
  const tyRe = /\b(Grpc\w+|Metadata|H2\w+|Hpack\w+|Transport\w*|Tls\w+|List|U8|String|Unit)\b/g;
  const hl = (src) => src.split("\n").map((l) => {
    const i = l.indexOf("//"), c = i >= 0 ? l.slice(0, i) : l;
    const cm = i >= 0 ? `<span class="tok-cm">${esc(l.slice(i))}</span>` : "";
    return esc(c).replace(/"([^"\\]|\\.)*"/g, '<span class="tok-str">$&</span>')
      .replace(/\b(\d+(?:u8|u16|u32)?)\b/g, '<span class="tok-num">$1</span>')
      .replace(kwRe, '<span class="tok-kw">$1</span>')
      .replace(tyRe, '<span class="tok-ty">$1</span>') + cm;
  }).join("\n");

  const S2B = (s) => `grpc.StringToBytes("${s}")`;
  const HH = (k, v) => `grpc.HpackHeader.New("${k}", ${v})`;
  const MD = "grpc.Metadata.New()";
  const G = "grpc.";

  const heroSnippets = {
    quickstart: {
      tag: "h2c · Unary RPC + Metadata",
      code: `import grpc\n\nfun Main() {\n  var srv = try ${G}GrpcServer.Bind("127.0.0.1", 0)\n  defer { srv.Close() }\n  srv.RegisterUnary("/demo.Greeter/SayHello", (req: ${G}GrpcRequest) => {\n    ${G}GrpcResponse.Ok(${G}StringToBytes("Hello, " + ${G}BytesToString(req.payload) + "!"))\n  })\n  let port = srv.Port(); let t = spawn { _ = srv.ServeOne() }\n  var cli = try ${G}GrpcClient.Connect("127.0.0.1", port)\n  var md = ${MD}; md.Set("x-request-id", "req-001")\n  md.SetBin("trace-bin", [0xDEu8, 0xADu8, 0xBEu8, 0xEFu8])\n  let resp = try cli.Unary("/demo.Greeter/SayHello", ${S2B("Lin")}, md)\n  Println(${G}BytesToString(resp.payload))\n  cli.Close(); t.Join()\n}`
    },
    tls: {
      tag: 'TLS 1.3 · ALPN "h2" · No Downgrade',
      code: `import grpc\n\nfun ConnectSecure(caPem: String) -> ${G}GrpcClient ! ${G}GrpcError {\n  var o = ${G}GrpcClientOptions.Default()\n  o.host = "api.example.com"; o.port = 443\n  o.tlsEnabled = true; o.serverName = "api.example.com"\n  o.rootCaPem = caPem // empty = system roots\n  o.defaultTimeoutNs = 5_000_000_000 // grpc-timeout: 5S\n  ${G}GrpcClient.ConnectWithOptions(o)\n}`
    },
    stream: {
      tag: "HTTP/2 Multiplexing · ServerStream & UnaryBatch",
      code: `import grpc\n\nfun RunStreams(var cli: ${G}GrpcClient) -> Unit ! ${G}GrpcError {\n  let items = try cli.ServerStream("/demo.Feed/Subscribe", ${S2B("events")}, ${MD})\n  let batch = try cli.UnaryBatch([\n    ${G}GrpcRequest.Unary("/demo.Greeter/SayHello", ${S2B("A")}, ${MD}),\n    ${G}GrpcRequest.Unary("/demo.Greeter/SayHello", ${S2B("B")}, ${MD}),\n  ])\n  Println(items.Len().ToString() + " / " + batch.Len().ToString())\n}`
    },
    hpack: {
      tag: "RFC 7541 HPACK + RFC 9113 Wire Codecs (All Targets)",
      code: `import grpc\n\nfun EncodeWire() -> List[U8] ! ${G}H2Error {\n  var enc = ${G}HpackEncoder.New() // 4096B dynamic table + Huffman\n  let block = enc.Encode([\n    ${HH(":method", '"POST"')}, ${HH(":path", '"/demo.Greeter/SayHello"')},\n    ${HH("content-type", "grpc.GRPC_CONTENT_TYPE")}, ${HH("te", '"trailers"')},\n  ])\n  ${G}EncodeH2Frame(${G}H2Frame.Headers(1u32, block, false, true))\n}`
    }
  };

  const heroCodeEl = document.querySelector("#heroCode code");
  let activeHero = "quickstart";
  function renderHero(k) {
    const it = heroSnippets[k] || heroSnippets.quickstart;
    activeHero = k;
    if (heroCodeEl) heroCodeEl.innerHTML = hl(it.code);
    const tag = $("heroFootTag"); if (tag) tag.textContent = it.tag;
    qAll("[data-hero-tab]").forEach((b) => { const on = b.getAttribute("data-hero-tab") === k; b.classList.toggle("active", on); b.setAttribute("aria-selected", String(on)); });
  }
  if (heroCodeEl) {
    renderHero("quickstart");
    qAll("[data-hero-tab]").forEach((b) => b.addEventListener("click", () => renderHero(b.getAttribute("data-hero-tab"))));
    const hc = $("heroCopyBtn"); if (hc) hc.addEventListener("click", () => copyText(heroSnippets[activeHero].code, hc));
  }

  const cfgRoot = $("configurator"); if (!cfgRoot) return;
  const st = { tr: "tls", mode: "unary", huff: true, win: 65535, to: "5S", side: "client" };
  const nsMap = { "": 0, "500m": 500000000, "5S": 5000000000, "30S": 30000000000 };
  const paths = { unary: "/demo.Echo/Call", server: "/demo.Feed/Stream", client: "/demo.Upload/Push", bidi: "/demo.Chat/Bidi" };

  function buildSnippet() {
    const tNs = nsMap[st.to] || 0, isTls = st.tr !== "h2c", isMtls = st.tr === "mtls";
    const winLine = st.win > 65535 ? `try conn.SendWindowUpdate(0u32, ${st.win - 65535})` : "// RFC 9113 default 65,535 B window";
    if (st.side === "server") {
      if (st.mode === "bidi") return `import grpc${isTls ? "\nimport tls" : ""}\n\nfun HandleBidi(var conn: ${G}H2Conn) -> Unit ! ${G}H2Error {\n  ${winLine}\n  for {\n    match try conn.ReadEvent() {\n      .Headers(sid, _, _) => try conn.SendHeaders(sid, [${HH(":status", '"200"')}, ${HH("content-type", "grpc.GRPC_CONTENT_TYPE")}], false)\n      .Data(sid, b, es) => {\n        if b.Len() > 0 { try conn.SendData(sid, b, false) }\n        if es { try conn.SendHeaders(sid, [${HH("grpc-status", '"0"')}], true) }\n      }\n      .GoAway(_, _, _) => return .Ok(.())\n      _ => {}\n    }\n  }\n}`;
      const reg = st.mode === "unary"
        ? `srv.RegisterUnary("${paths.unary}", (r: ${G}GrpcRequest) => ${G}GrpcResponse.Ok(r.payload))`
        : st.mode === "server"
          ? `srv.RegisterServerStream("${paths.server}", (r: ${G}GrpcRequest) => ${G}GrpcResponse.OkStream([r.payload, ${S2B("chunk-2")}]))`
          : `srv.RegisterClientStream("${paths.client}", (r: ${G}GrpcRequest) => ${G}GrpcResponse.Ok(${G}StringToBytes(r.messages.Len().ToString())))`;
      const bind = isMtls
        ? `var tc = try tls.TlsServerConfig.FromPem(certPem, keyPem)\n  tc.alpnProtocols = ["h2"]; tc.requireClientAuth = true; tc.clientRootCaPem = caPem\n  var srv = try ${G}GrpcServer.BindTls("0.0.0.0", 50051, tc)`
        : isTls
          ? `var o = ${G}GrpcServerOptions.Default(); o.tlsEnabled = true; o.certPem = certPem; o.keyPem = keyPem\n  var srv = try ${G}GrpcServer.BindWithOptions("0.0.0.0", 50051, o)`
          : `var srv = try ${G}GrpcServer.Bind("127.0.0.1", 50051)`;
      const sig = isMtls ? "certPem: String, keyPem: String, caPem: String" : isTls ? "certPem: String, keyPem: String" : "";
      return `import grpc${isMtls ? "\nimport tls" : ""}\n\nfun Serve(${sig}) -> Unit ! ${G}GrpcError {\n  ${bind}\n  defer { srv.Close() }\n  ${reg}\n  srv.Serve()\n}`;
    }
    if (st.mode === "bidi" || isMtls) {
      const dial = isMtls
        ? `var tc = tls.TlsClientConfig.Default(); tc.serverName = "api.example.com"; tc.alpnProtocols = ["h2"]\n  tc.clientCertPem = cCert; tc.clientKeyPem = cKey; try tc.AddRootCaPem(caPem)\n  var conn = try ${G}H2Conn.ClientHandshakeTransport(${G}Transport.Tls(try tls.TlsClient.Connect("api.example.com", 443, tc)))`
        : `var tc = ${G}TransportConfig.Default(); tc.host = "${isTls ? "api.example.com" : "127.0.0.1"}"; tc.port = ${isTls ? 443 : 50051}${isTls ? '; tc.tlsEnabled = true; tc.serverName = "api.example.com"; tc.requireAlpn = "h2"' : ""}\n  var conn = try ${G}H2Conn.ClientHandshakeTransport(try ${G}ConnectTransport(tc))`;
      return `import grpc${isMtls ? "\nimport tls" : ""}\n\n// ${isMtls ? "mTLS (ALPN h2)" : "H2Conn full-duplex"} · HPACK Huffman=${st.huff}\nfun RunConn(${isMtls ? "caPem: String, cCert: String, cKey: String" : ""}) -> Unit ! ${G}H2Error {\n  ${dial}\n  defer { conn.Close() }\n  ${winLine}\n  try conn.SendHeaders(1u32, [\n    ${HH(":method", '"POST"')}, ${HH(":scheme", `"${isTls ? "https" : "http"}"`)},\n    ${HH(":path", `"${paths[st.mode]}"`)}, ${HH("content-type", "grpc.GRPC_CONTENT_TYPE")},\n    ${HH("te", '"trailers"')},${st.to ? ` ${HH("grpc-timeout", `"${st.to}"`)},` : ""}\n  ], false)\n  try conn.SendData(1u32, ${G}EncodeGrpcMessage(${S2B("ping")}), true)\n  _ = try conn.ReadEvent(); .Ok(.())\n}`;
    }
    const conn = isTls
      ? `var o = ${G}GrpcClientOptions.Default(); o.host = "api.example.com"; o.port = 443\n  o.tlsEnabled = true; o.serverName = "api.example.com"${tNs ? `; o.defaultTimeoutNs = ${tNs}` : ""}\n  var cli = try ${G}GrpcClient.ConnectWithOptions(o)`
      : `var cli = try ${G}GrpcClient.Connect("127.0.0.1", 50051)${tNs ? `\n  cli.SetTimeoutNs(${tNs})` : ""}`;
    const call = st.mode === "unary"
      ? `let resp = try cli.Unary("${paths.unary}", ${S2B("hello")}, md)`
      : st.mode === "server"
        ? `let chunks = try cli.ServerStream("${paths.server}", ${S2B("sub")}, md)`
        : `let resp = try cli.ClientStream("${paths.client}", [${S2B("p1")}, ${S2B("p2")}], md)`;
    return `import grpc\n\n// HPACK Huffman=${st.huff} (${st.huff ? "12-bit 2-symbol @NoGC" : "enc.SetUseHuffman(false)"})\nfun CallRpc() -> Unit ! ${G}GrpcError {\n  ${conn}\n  defer { cli.Close() }\n  var md = ${MD}; md.Set("x-trace-id", "lin-h2-01")\n  ${call}\n  .Ok(.())\n}`;
  }

  const renderWire = () => {
    const host = $("wireFrames"); if (!host) return;
    const rows = st.tr === "h2c"
      ? [["ctrl", "PREFACE", "PRI * HTTP/2.0\\r\\n\\r\\nSM\\r\\n\\r\\n (24B) + SETTINGS", "stream=0"]]
      : [
          ["tls", st.tr === "tls" ? "TLS 1.3" : "mTLS 1.3", st.tr === "tls" ? 'ALPN "h2" + X.509 Verify (No Downgrade)' : 'ALPN "h2" + CertificateRequest + Client Verify', st.tr === "tls" ? "ALPN=h2" : "DUAL_CERT"],
          ["ctrl", "SETTINGS", "24B HTTP/2 Preface + SETTINGS & ACK", "stream=0"]
        ];
    if (st.win > 65535) rows.push(["ctrl", "WINDOW_UPDATE", `+${(st.win - 65535).toLocaleString()} B (target ${st.win.toLocaleString()} B)`, "stream=0"]);
    rows.push(["", "HEADERS", `9B hdr | :method POST, :scheme ${st.tr === "h2c" ? "http" : "https"}, :path ${paths[st.mode]}${st.to ? `, grpc-timeout: ${st.to}` : ""} [${st.huff ? "H=1 Huffman" : "H=0 Literal"}]`, "END_HEADERS · s=1"]);
    const dRows = {
      unary: [["data", "DATA (C->S)", "5B LPM (flag=0x00 | 4B BE len) + payload", "END_STREAM · s=1"], ["data", "DATA (S->C)", "200 OK + 5B LPM response (writev)", "s=1"]],
      server: [["data", "DATA (C->S)", "5B LPM request -> HalfClosedLocal", "END_STREAM · s=1"], ["data", "DATA xN (S->C)", "Ordered 5B LPM stream on s=1", "STREAM · s=1"]],
      client: [["data", "DATA xN (C->S)", "Chunked 5B LPM frames (p1, p2)", "END_STREAM · s=1"], ["data", "DATA (S->C)", "Single aggregated 5B LPM response", "s=1"]],
      bidi: [["data", "DATA <->", "Bidirectional 5B LPM frames via H2Conn", "OPEN · s=1"]]
    };
    rows.push(...dRows[st.mode], ["", "TRAILERS", "HEADERS (grpc-status: 0 + metadata)", "END_STREAM · s=1"]);
    host.innerHTML = rows.map(([c, t, d, f]) => `<div class="wf-row"><span class="wf-type ${c}">${esc(t)}</span><span class="wf-detail">${esc(d)}</span><span class="wf-flags">${esc(f)}</span></div>`).join("");
    const badge = $("wireBadge"); if (badge) badge.textContent = `${st.tr.toUpperCase()} · ${st.win.toLocaleString()} B · ${st.huff ? "Huffman" : "Literal"}`;
    const note = $("wireNote"); if (note) note.textContent = st.mode === "bidi"
      ? (isZh ? "提示：高层流式 API 为全量缓冲；增量双向流请使用 H2Conn.SendData + ReadEvent。" : "Note: High-level stream APIs buffer full streams; use H2Conn.SendData + ReadEvent for incremental bidi.")
      : (isZh ? "线协议布局对应 RFC 9113 §4.1（9B 帧头）、RFC 7541 HPACK 与 gRPC 5B 长度前缀帧。" : "Wire layout matches RFC 9113 §4.1 (9B header), RFC 7541 HPACK, and gRPC 5B LPM framing.");
  };

  const cfgCodeEl = document.querySelector("#cfgCode code");
  let currentCode = "";
  function update() {
    currentCode = buildSnippet();
    if (cfgCodeEl) cfgCodeEl.innerHTML = hl(currentCode);
    renderWire();
    const sync = (a, v, ar = "aria-pressed") => qAll(`[${a}]`, cfgRoot).forEach((b) => {
      const on = b.getAttribute(a) === String(v); b.classList.toggle("active", on); b.setAttribute(ar, String(on));
    });
    sync("data-cfg-transport", st.tr); sync("data-cfg-mode", st.mode);
    sync("data-cfg-window", st.win); sync("data-cfg-timeout", st.to); sync("data-cfg-side", st.side, "aria-selected");
    const hb = $("cfgHuffmanBtn");
    if (hb) { hb.classList.toggle("active", st.huff); hb.setAttribute("aria-pressed", String(st.huff)); hb.textContent = st.huff ? (isZh ? "已开启 (H=1)" : "ON (H=1)") : (isZh ? "原始字面 (H=0)" : "OFF (H=0)"); }
  }
  const bind = (a, fn) => qAll(`[${a}]`, cfgRoot).forEach((b) => b.addEventListener("click", () => { fn(b.getAttribute(a)); update(); }));
  bind("data-cfg-transport", (v) => { st.tr = v; });
  bind("data-cfg-mode", (v) => { st.mode = v; });
  bind("data-cfg-window", (v) => { st.win = Number(v); });
  bind("data-cfg-timeout", (v) => { st.to = v; });
  bind("data-cfg-side", (v) => { st.side = v; });
  const hb = $("cfgHuffmanBtn"); if (hb) hb.addEventListener("click", () => { st.huff = !st.huff; update(); });
  const cc = $("cfgCopyBtn"); if (cc) cc.addEventListener("click", () => copyText(currentCode, cc));
  update();
})();
