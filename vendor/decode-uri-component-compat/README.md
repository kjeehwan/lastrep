# URI decoder compatibility adapter

query-string 7 requires decode-uri-component as a CommonJS
function. The upstream security fix in 0.5.0 is an ESM default export.
The root npm override resolves their dependency to this adapter, which exposes
that default export without modifying or copying the upstream algorithm.

The npm alias is pinned to upstream decode-uri-component 0.5.1; the old recursive
decoder is not included. Metro transforms the ESM dependency for the native app
and web builds. Node-side usage requires synchronous ESM require support (the
project's Node 22.18+ runtime supports it).

See [the original advisory](https://github.com/advisories/GHSA-vcc3-ghjq-m6fr) and
[the follow-up fix](https://github.com/advisories/GHSA-qr28-fpjm-wq7f).

Remove this adapter and the root override when the dependency tree
no longer requires the CommonJS decoder. Keep parsing and malformed
input regression tests when upgrading or removing the adapter.
