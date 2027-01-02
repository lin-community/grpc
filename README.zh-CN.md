# grpc

[English](README.md) | 简体中文

纯 Lin（`[pure]`）RFC 9113 HTTP/2、RFC 7541 HPACK（含 12-bit 双符号哈夫曼编解码）与 gRPC 客户端/服务端库（仅依赖纯 Lin `lin-community/tls >= 0.5.2`，零 FFI）。

## 特性

- **零 FFI、模块化结构**：拆分为 `http2` / `http2_frames` / `http2_stream` / `hpack` / `hpack_huffman` / `http2_net` / `http2_session` / `http2_server` / `http2_raw` / `grpc` / `grpc_codec` / `grpc_net`。
- **高性能编解码与传输**：`@NoGC` 12-bit 双符号哈夫曼解码、缓存静态表 + 零分配 `Slice[U8]` HPACK/HTTP/2/gRPC 编解码、无堆分配位掩码请求头校验、单次 `writev(2)` 合并 `HEADERS+DATA+TRAILERS` 发送、O(1) 路由分发与无锁原子关闭标志。

## 性能基准（Apple Silicon，`Lin 0.22.0 --opt speed`）

使用 `lin bench --opt speed --time 100ms --samples 3 .` 实测：

| 基准项 | `0.2.11` 中位数 | 吞吐 | 内存 / 分配 |
|---|---:|---:|---:|
| `BenchGrpcHpackHuffmanRoundtrip4KB` | **34.6 us** | `56.2 MB/s` | `8.8 KB / 5a` |
| `BenchGrpcHttp2FrameEncodeDecode64KB` | **3.8 us** | `16.21 GB/s` | `64.2 KB / 7a` |
| `BenchGrpcHpackEncodeDecodeHeaders` | **1.1 us** | `104.8 MB/s` | `387 B / 4a` |
| `BenchGrpcMessageEncodeDecode1KB` | **920.6 ns** | `1.04 GB/s` | `2.4 KB / 6a` |
| `BenchTransportPlainRoundTrip1KB` | **29.1 us** | `67.1 MB/s` | `0 B / 0a` |

*压测说明：已在 macOS / Lin `0.22.0`（`--opt speed`）上完成 60s 并发回环压测与 RST_STREAM/超限/超时故障注入验证；24 小时 `x86_64-linux` 长稳压测尚未运行。*

## 安装与验证

```toml
[dependencies]
"lin-community/grpc" = "0.2.11"
```

```bash
lin fetch
lin fmt --check . && lin check --deny-warnings --include-tests . && lin test --no-cache .
```

## 许可证

Apache-2.0，详见 [LICENSE](LICENSE)。
