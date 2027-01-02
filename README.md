# grpc

English | [简体中文](README.zh-CN.md)

Pure-Lin **RFC 9113 HTTP/2**, **RFC 7541 HPACK** (with 2-symbol 12-bit canonical Huffman coding), and **gRPC over HTTP/2** (`h2c` prior-knowledge or **TLS 1.3 with ALPN `"h2"`**) client and server library. Only dependency: the pure-Lin `lin-community/tls` (`>= 0.5.2`) package (zero FFI, zero native code).

## Features

- **100% Pure Lin (`[pure]`)** — zero FFI, zero `@Extern`/`@Link`, only pure-Lin dependencies (`lin-community/tls`). Wire codecs (`hpack.lin`, `http2.lin`, `grpc.lin`) work across all targets; networked transport (`H2Client`, `H2Server`, `GrpcClient`, `GrpcServer`, `Transport`) is gated via `@file:When(BuildTarget.HAS_NET)`.
- **RFC 7541 HPACK (`src/hpack.lin`)**:
  - 61-entry static table and FIFO dynamic table with RFC 7541 §4.1 32-byte entry overhead & eviction.
  - `N`-bit prefix integer codec (`EncodePrefixInt` / `DecodePrefixInt`).
  - Full 256-symbol + EOS canonical **Huffman encoder & decoder** with strict EOS and padding validation.
  - Indexed, literal-with-incremental-indexing, without-indexing, never-indexed, and dynamic-table-size-update representations.
  - Verified byte-for-byte against **RFC 7541 Appendix C.1–C.6** official test vectors.
- **RFC 9113 HTTP/2 (`src/http2.lin`, `src/http2_net.lin`)**:
  - Connection preface, 9-byte frame header, and all standard frame types (`DATA`, `HEADERS`, `PRIORITY`, `RST_STREAM`, `SETTINGS` + ACK, `PING` + ACK, `GOAWAY`, `WINDOW_UPDATE`, `CONTINUATION`).
  - `PADDED` and `PRIORITY` frame stripping, header block assembly across `CONTINUATION`, stream state machine, and connection/per-stream flow control (`65,535` default window + automatic `WINDOW_UPDATE` emission).
  - Reusable multiplexed `H2Client` and `H2Server` over plaintext TCP (`h2c` prior-knowledge) or TLS 1.3 (`h2` negotiated via ALPN), using `std.net` v2 zero-copy reads/writes and head-offset read-buffer compaction.
  - Unified `src/transport.lin` `Transport` (`Plain(net.TcpStream) | Tls(tls.TlsStream)`) with `ReadInto`, `WriteAll`, `WriteBytes`, `WriteString`, `SetTimeoutMs`, and `Close`.
  - TLS 1.3 defaults to full certificate-chain + hostname verification (custom `rootCaPem` supported for private CAs/loopback tests) and **never downgrades to plaintext** on handshake, verification, or ALPN failure. `H2ClientOptions`/`H2ServerOptions`/`GrpcClientOptions`/`GrpcServerOptions`/`TransportConfig` TLS fields all have backward-compatible defaults (`tlsEnabled = false`, `rootCaPem = ""`, `serverName = ""`).
- **gRPC over HTTP/2 (`src/grpc.lin`, `src/grpc_net.lin`)**:
  - 5-byte length-prefixed message framing (`compressedFlag + 4-byte BE length + payload`), multi-message stream framing, and max-message-size enforcement (`ResourceExhausted`).
  - All 17 canonical `GrpcStatus` codes (`Ok = 0` .. `Unauthenticated = 16`), HTTP-to-gRPC status mapping, `grpc-message` percent-encoding/decoding, and `grpc-timeout` (`H`/`M`/`S`/`m`/`u`/`n`).
  - Multi-value ASCII & `-bin` Base64 `Metadata` for request headers, response headers, and trailers.
  - `GrpcClient` (`Connect`, `ConnectWithOptions`, `Unary`, `ServerStream`, `ClientStream`, `UnaryBatch`, `Close`) and `GrpcServer` (`Bind`, `BindWithOptions`, `BindTls`, `RegisterUnary`, `RegisterServerStream`, `RegisterClientStream`, `ServeOne`, `Serve`, `Port`, `Close`) with Trailers-Only error responses over `h2c` or TLS 1.3 (`h2`).
  - Operates on raw message bytes (`List[U8]`), pairing seamlessly with `protobuf`'s `EncodeProto()` / `DecodeProto()`.

## Installation

```toml
[dependencies]
"lin-community/grpc" = "0.2.11"
```

The pure-Lin `lin-community/tls` (`>= 0.5.2`) dependency is resolved transitively by `lin fetch .`.

## Benchmarks (Apple Silicon, `Lin 0.22.0 --opt speed`)

Measured with `lin bench --opt speed --time 100ms --samples 3 .`:

| Benchmark | `0.2.11` Median | Throughput | B/op / allocs |
|---|---:|---:|---:|
| `BenchGrpcHpackHuffmanRoundtrip4KB` | **34.6 us** | `56.2 MB/s` | `8.8 KB / 5a` |
| `BenchGrpcHttp2FrameEncodeDecode64KB` | **3.8 us** | `16.21 GB/s` | `64.2 KB / 7a` |
| `BenchGrpcHpackEncodeDecodeHeaders` | **1.1 us** | `104.8 MB/s` | `387 B / 4a` |
| `BenchGrpcMessageEncodeDecode1KB` | **920.6 ns** | `1.04 GB/s` | `2.4 KB / 6a` |
| `BenchTransportPlainRoundTrip1KB` | **29.1 us** | `67.1 MB/s` | `0 B / 0a` |

*Stress verification note: 60s concurrent macOS loopback stress + RST_STREAM/oversize/deadline fault injection passed on Lin `0.22.0` (`--opt speed`); a 24h `x86_64-linux` soak has not been run yet.*

## Quick Start

```lin
import grpc

fun Main() {
	var srv = match grpc.GrpcServer.Bind("127.0.0.1", 0) {
		.Ok(s) => s
		.Err(e) => { Println(e.Format()); return }
	}
	defer { srv.Close() }

	srv.RegisterUnary("/demo.Greeter/SayHello", (req: grpc.GrpcRequest) => {
		let name = grpc.BytesToString(req.payload)
		grpc.GrpcResponse.Ok(grpc.StringToBytes("Hello, " + name + "!"))
	})

	let port = srv.Port()
	let t = spawn { _ = srv.ServeOne() }

	var cli = match grpc.GrpcClient.Connect("127.0.0.1", port) {
		.Ok(c) => c
		.Err(e) => { Println(e.Format()); return }
	}

	var md = grpc.Metadata.New()
	md.Set("x-request-id", "req-001")
	md.SetBin("trace-bin", [0xDEu8, 0xADu8, 0xBEu8, 0xEFu8])

	match cli.Unary("/demo.Greeter/SayHello", grpc.StringToBytes("Lin"), md) {
		.Ok(resp) => Println(grpc.BytesToString(resp.payload))
		.Err(e) => Println(e.Format())
	}

	cli.Close()
	t.Join()
}
```

## HTTP/2 over TLS (`h2`)

Enable TLS 1.3 with mandatory ALPN `"h2"` via the options structs (all new TLS fields default to plaintext-compatible values):

```lin
var opts = grpc.GrpcClientOptions.Default()
opts.host = "api.example.com"
opts.port = 443
opts.tlsEnabled = true
opts.serverName = "api.example.com"
// Optional: custom/private CA PEM bundle. System roots are used when empty.
// opts.rootCaPem = caPem

var client = match grpc.GrpcClient.ConnectWithOptions(opts) {
	.Ok(c) => c
	.Err(e) => { Println(e.Format()); return }
}
defer { client.Close() }
```

Servers can enable TLS with PEM files via `GrpcServer.BindWithOptions` (`tlsEnabled = true`, `certPem`, `keyPem`) or directly with a `tls.TlsServerConfig` via `GrpcServer.BindTls(host, port, tlsConfig)` / `H2Server.BindTls(...)`. Both sides enforce ALPN `"h2"`, verify the server certificate chain and hostname by default, and reject untrusted certificates, hostname mismatches, missing/mismatched ALPN, and plaintext downgrade attempts.

## Known Limitations

- **Connect timeout**: `std.net.TcpStream.Connect` does not expose a connect-phase deadline; use `H2Conn.SetReadTimeoutMs`/`SetWriteTimeoutMs` or `H2Client.SetReadTimeoutMs`/`SetWriteTimeoutMs` for I/O timeouts.
- **Multiplexed writes**: `H2Conn.SendData` waits synchronously for send-window availability when the peer window is exhausted, so concurrent streams on one connection serialize while waiting for `WINDOW_UPDATE`.
- **Request buffering**: `H2Server.ServeConn` buffers each stream's request body before invoking the handler.
- **TLS timeouts**: TLS 1.3 handshake applies the configured read/write timeouts to the underlying socket; `SetReadTimeoutMs`/`SetWriteTimeoutMs` after connect are no-ops for established TLS streams (plaintext `h2c` supports live updates).
- **ALPN**: TLS HTTP/2 requires ALPN `"h2"`; servers without `"h2"` and clients that omit it are rejected.
- **Fully buffered streaming APIs**: `ServerStream` and `ClientStream` buffer complete streams in memory rather than streaming incrementally.
- **Message-size checks after buffering**: `maxMessageSize` is enforced only after the full message has been buffered, and inbound headers/metadata have no size limit.

## Development & Verification

```bash
lin fmt -w .
lin fmt --check .
lin check --deny-warnings --include-tests .
lin test --no-cache .
lin test --no-cache --opt speed .
lin test --no-cache --race .
lin test --no-cache --ubsan .
lin bench --opt speed --samples 5 --time 200ms .
```

## License

Licensed under the [Apache License 2.0](LICENSE).
