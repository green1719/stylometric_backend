import { env, AutoTokenizer, AutoProcessor, SiglipTextModel, SiglipVisionModel, RawImage } from '@huggingface/transformers'

const MODEL_ID = 'Xenova/siglip-base-patch16-224'
env.allowLocalModels = true
env.allowRemoteModels = false
env.localModelPath = '/models/'
if (env.backends.onnx?.wasm) {
  env.backends.onnx.wasm.numThreads = 1
  env.backends.onnx.wasm.wasmPaths = new URL('/wasm/', self.location.href).href
}

const options = { device: 'wasm', dtype: 'q8' } as const

async function loadModels() {
  const [tokenizer, processor, text, vision] = await Promise.all([
    AutoTokenizer.from_pretrained(MODEL_ID),
    AutoProcessor.from_pretrained(MODEL_ID),
    SiglipTextModel.from_pretrained(MODEL_ID, options),
    SiglipVisionModel.from_pretrained(MODEL_ID, options),
  ])
  return { tokenizer, processor, text, vision }
}

let modelsPromise: ReturnType<typeof loadModels> | undefined

self.addEventListener('message', async (event: MessageEvent<{
  image: File
  missing: { id: number; description: string }[]
}>) => {
  try {
    modelsPromise ??= loadModels().catch((error) => { modelsPromise = undefined; throw error })
    const { tokenizer, processor, text, vision } = await modelsPromise
    const embeddings: Record<number, number[]> = {}
    for (const item of event.data.missing) {
      const inputs = await tokenizer(item.description, { padding: 'max_length', truncation: true })
      const output = await text(inputs)
      embeddings[item.id] = Array.from(output.pooler_output.data)
    }

    const objectURL = URL.createObjectURL(event.data.image)
    try {
      const image = await RawImage.read(objectURL)
      const inputs = await processor(image)
      const output = await vision(inputs)
      self.postMessage({ type: 'result', embeddings, imageVector: Array.from(output.pooler_output.data) })
    } finally {
      URL.revokeObjectURL(objectURL)
    }
  } catch (error) {
    self.postMessage({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
})
