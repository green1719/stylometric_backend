import { configureStore, createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { fetchSamples } from './api'
import type { Sample } from './types'

export const loadSamples = createAsyncThunk('samples/load', fetchSamples)

const samplesSlice = createSlice({
  name: 'samples',
  initialState: { items: [] as Sample[], status: 'idle' as 'idle' | 'loading' | 'ready' | 'error', error: '' },
  reducers: {},
  extraReducers: (builder) => builder
    .addCase(loadSamples.pending, (state) => { state.status = 'loading'; state.error = '' })
    .addCase(loadSamples.fulfilled, (state, action) => { state.items = action.payload; state.status = 'ready' })
    .addCase(loadSamples.rejected, (state, action) => { state.status = 'error'; state.error = action.error.message ?? 'Ошибка загрузки' }),
})

export interface CachedEmbedding { description: string; vector: number[] }
const embeddingsSlice = createSlice({
  name: 'embeddings',
  initialState: {} as Record<number, CachedEmbedding>,
  reducers: {
    cacheEmbeddings(state, action: PayloadAction<Record<number, CachedEmbedding>>) {
      Object.assign(state, action.payload)
    },
  },
})

export const { cacheEmbeddings } = embeddingsSlice.actions
export const store = configureStore({ reducer: { samples: samplesSlice.reducer, embeddings: embeddingsSlice.reducer } })
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
