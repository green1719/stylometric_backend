import { fetch as tauriFetch } from '@tauri-apps/plugin-http'
import { API_BASE, IS_TAURI } from './config'
import type { Sample, SampleDTO } from './types'

interface SampleListResponse { items: SampleDTO[] }

export async function fetchSamples(): Promise<Sample[]> {
  const url = `${API_BASE}/api/samples`
  const response = IS_TAURI ? await tauriFetch(url) : await fetch(url)
  if (!response.ok) throw new Error(`Веб-сервис вернул HTTP ${response.status}`)
  const data = await response.json() as SampleListResponse
  return (data.items ?? []).map((item) => ({
    id: item.stylometry_sample_id,
    author: item.stylometry_sample_text_creator,
    excerpt: item.stylometry_sample_descr,
    visualDescriptionEN: item.stylometry_sample_visual_description_en ?? '',
    imageURL: item.stylometry_sample_image_url ?? '',
    videoURL: item.stylometry_sample_video_url ?? '',
    averageSentenceLength: item.stylometry_sample_average_sentence_length ?? 0,
    conjunctionFrequency: item.stylometry_sample_conjunction_frequency ?? 0,
    createdAt: item.stylometry_sample_created_at,
  }))
}
