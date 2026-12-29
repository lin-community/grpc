# grpc

[English](README.md) | 简体中文

纯 Lin（`[pure]`）RFC 9113 HTTP/2、RFC 7541 HPACK（含 12-bit 双符号哈夫曼编解码）与 gRPC 客户端/服务端库（仅依赖纯 Lin `lin-community/tls >= 0.5.2`，零 FFI）。

## 特性

- **零 FFI、模块化结构**：拆分为 `http2` / `http2_frames` / `http2_stream` / `hpack` / `hpack_huffman` / `http2_net` / `http2_session` / `http2_server` / `http2_raw` / `grpc` / `grpc_codec` / `grpc_net`。
- **高性能编解码与传输**：`@NoGC` 12-bit 双符号哈夫曼解码、缓存静态表 + 零分配 `Slice[U8]` HPACK/HTTP/2/gRPC 编解码、无堆分配位掩码请求头校验、单次 `writev(2)` 合并 `HEADERS+DATA+TRAILERS` 发送、O(1) 路由分发与无锁原子关闭标志。

## 性能基准（Apple M6，`Lin 0.22.0-rc.1 --opt speed`）

| 场景 | 优化前（`0.2.5`） | 优化后（`0.2.6`） | 提升 |
|---|---:|---:|---|
| Huffman 198B 编码 | 939 kops/s (1,064 ns) | **1,164 kops/s (858 ns)** | **+24.0%** |
| Huffman 198B 解码 | 443 kops/s (2,257 ns) | **637 kops/s (1,569 ns)** | **+43.8%**（1.9 KiB 达 `169 MB/s`） |
| HPACK 10 头冷解码 + RFC 9113 校验 | 98 kops/s (10.19 µs) | **164 kops/s (6.08 µs)** | **+67.6%** |
| gRPC Unary RPC（64B，`h2c` 回环） | 16,702 rpc/s (59.9 µs) | **19,023 rpc/s (52.6 µs)** | **+13.9%** |
| gRPC Unary RPC（4 KiB，`h2c` 回环） | 14,395 rpc/s (69.5 µs) | **17,754 rpc/s (56.3 µs)** | **+23.3%** |
| gRPC 多路复用批处理（16 并发流） | 28,994 rpc/s (34.5 µs/rpc) | **46,043 rpc/s (21.7 µs/rpc)** | **+58.8%** |

## 安装与验证

```toml
[dependencies]
"lin-community/grpc" = "0.2.6"
```

```bash
lin fetch
lin fmt --check . && lin check --deny-warnings --include-tests . && lin test --no-cache .
```

## 许可证

Apache-2.0，详见 [LICENSE](LICENSE)。
