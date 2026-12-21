# grpc

Pure-Lin **RFC 9113 HTTP/2**, **RFC 7541 HPACK** (with full 256-symbol canonical Huffman coding), and **gRPC over HTTP/2 (`h2c`)** client and server library with **zero external dependencies**.

## Features

- **100% Pure Lin (`[pure]`)** — zero FFI, zero `@Extern`/`@Link`, zero external dependencies. Wire codecs (`hpack.lin`, `http2.lin`, `grpc.lin`) work across all targets; TCP transport (`H2Client`, `H2Server`, `GrpcClient`, `GrpcServer`) is gated via `@file:When(BuildTarget.HAS_NET)`.
- **RFC 7541 HPACK (`src/hpack.lin`)**:
  - 61-entry static table and FIFO dynamic table with RFC 7541 §4.1 32-byte entry overhead & eviction.
  - `N`-bit prefix integer codec (`EncodePrefixInt` / `DecodePrefixInt`).
  - Full 256-symbol + EOS canonical **Huffman encoder & decoder** with strict EOS and padding validation.
  - Indexed, literal-with-incremental-indexing, without-indexing, never-indexed, and dynamic-table-size-update representations.
  - Verified byte-for-byte against **RFC 7541 Appendix C.1–C.6** official test vectors.
- **RFC 9113 HTTP/2 (`src/http2.lin`, `src/http2_net.lin`)**:
  - Connection preface, 9-byte frame header, and all standard frame types (`DATA`, `HEADERS`, `PRIORITY`, `RST_STREAM`, `SETTINGS` + ACK, `PING` + ACK, `GOAWAY`, `WINDOW_UPDATE`, `CONTINUATION`).
  - `PADDED` and `PRIORITY` frame stripping, header block assembly across `CONTINUATION`, stream state machine, and connection/per-stream flow control (`65,535` default window + automatic `WINDOW_UPDATE` emission).
  - Reusable multiplexed `H2Client` and `H2Server` over `std.net.TcpStream` (`h2c` prior-knowledge HTTP/2).
- **gRPC over HTTP/2 (`src/grpc.lin`, `src/grpc_net.lin`)**:
  - 5-byte length-prefixed message framing (`compressedFlag + 4-byte BE length + payload`), multi-message stream framing, and max-message-size enforcement (`ResourceExhausted`).
  - All 17 canonical `GrpcStatus` codes (`Ok = 0` .. `Unauthenticated = 16`), HTTP-to-gRPC status mapping, `grpc-message` percent-encoding/decoding, and `grpc-timeout` (`H`/`M`/`S`/`m`/`u`/`n`).
  - Multi-value ASCII & `-bin` Base64 `Metadata` for request headers, response headers, and trailers.
  - `GrpcClient` (`Connect`, `Unary`, `ServerStream`, `ClientStream`, `UnaryBatch`, `Close`) and `GrpcServer` (`Bind`, `RegisterUnary`, `RegisterServerStream`, `RegisterClientStream`, `ServeOne`, `Serve`, `Port`, `Close`) with Trailers-Only error responses.
  - Operates on raw message bytes (`List[U8]`), pairing seamlessly with `protobuf`'s `EncodeProto()` / `DecodeProto()`.

## Installation

```toml
[dependencies]
grpc = "0.1.0"
```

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

## Known Limitations

- **Connect timeout**: `std.net.TcpStream.Connect` does not expose a connect-phase deadline; use `H2Conn.SetReadTimeoutMs`/`SetWriteTimeoutMs` or `H2Client.SetReadTimeoutMs`/`SetWriteTimeoutMs` for I/O timeouts.
- **Multiplexed writes**: `H2Conn.SendData` waits synchronously for send-window availability when the peer window is exhausted, so concurrent streams on one connection serialize while waiting for `WINDOW_UPDATE`.
- **Request buffering**: `H2Server.ServeConn` buffers each stream's request body before invoking the handler.
- **h2c only**: transport uses plaintext HTTP/2 with prior knowledge (`h2c`); TLS is not supported.
- **Fully buffered streaming APIs**: `ServerStream` and `ClientStream` buffer complete streams in memory rather than streaming incrementally.
- **Message-size checks after buffering**: `maxMessageSize` is enforced only after the full message has been buffered, and inbound headers/metadata have no size limit.

## Development & Verification

```bash
lin fmt -w .
lin fmt --check
lin check --deny-warnings
lin test --no-cache
```

## License

Licensed under the [Apache License 2.0](LICENSE).
