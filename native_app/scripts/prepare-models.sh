#!/usr/bin/env bash
set -euo pipefail

app_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
model_dir="$app_dir/public/models/Xenova/siglip-base-patch16-224"
wasm_dir="$app_dir/public/wasm"
mkdir -p "$model_dir/onnx" "$wasm_dir"

if [[ $# -ge 1 ]]; then
  archive_path="$1"
  scratch_dir="$(mktemp -d)"
  trap 'rm -rf "$scratch_dir"' EXIT
  unzip -q "$archive_path" 'public/models/Xenova/siglip-base-patch16-224/*' 'public/wasm/*' -d "$scratch_dir"
  cp -R "$scratch_dir/public/models/Xenova/siglip-base-patch16-224/." "$model_dir/"
  cp -R "$scratch_dir/public/wasm/." "$wasm_dir/"
else
  base_url='https://huggingface.co/Xenova/siglip-base-patch16-224/resolve/main'
  for file_name in config.json preprocessor_config.json special_tokens_map.json tokenizer.json tokenizer_config.json spiece.model onnx/text_model_quantized.onnx onnx/vision_model_quantized.onnx; do
    curl -fL --retry 3 "$base_url/$file_name" -o "$model_dir/$file_name"
  done
  cp "$app_dir/node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm" "$wasm_dir/"
  cp "$app_dir/node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs" "$wasm_dir/"
fi

test -s "$model_dir/onnx/text_model_quantized.onnx"
test -s "$model_dir/onnx/vision_model_quantized.onnx"
test -s "$wasm_dir/ort-wasm-simd-threaded.wasm"
printf 'Локальная модель SigLIP подготовлена.\n'
