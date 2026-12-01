export interface SampleDTO {
  stylometry_sample_id: number
  stylometry_sample_text_creator: string
  stylometry_sample_descr: string
  stylometry_sample_visual_description_en: string
  stylometry_sample_image_url: string
  stylometry_sample_video_url: string
  stylometry_sample_average_sentence_length: number
  stylometry_sample_conjunction_frequency: number
  stylometry_sample_created_at: string
}

export interface Sample {
  id: number
  author: string
  excerpt: string
  visualDescriptionEN: string
  imageURL: string
  videoURL: string
  averageSentenceLength: number
  conjunctionFrequency: number
  createdAt: string
}
