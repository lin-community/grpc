# grpc

[English](README.md) | 简体中文

纯 Lin（`[pure]`）HTTP/2 帧协议、HPACK 头部压缩与 gRPC 客户端/服务端库。

## 特性

- **零 FFI、全文件 `<= 535L`**（按语义拆分为 `http2` / `http2_frames` / `http2_stream` / `hpack` / `hpack_huffman` / `http2_net` / `http2_session` / `http2_server` / `grpc` / `grpc_codec`）。
- **安全注释完备**：`hpackHuffmanLock` / `hpackHuffmanCache` 单例初始化附 `// SAFETY:` 契约。

## 安装与验证

```bash
lin add lin-community/grpc
lin fmt --check . && lin check --deny-warnings . && lin test --no-cache -v .
```

## 许可证

Apache-2.0，详见 [LICENSE](LICENSE)。
