import type { BreedAnalysisResult } from '../types';

export interface SampleImage {
  id: string;
  name: string;
  breedName: string;
  imageUrl: string;
  result: BreedAnalysisResult;
}

export const sampleGirResult: BreedAnalysisResult = {
  modelAvailable: true,
  inferenceStatus: 'COMPLETED',
  identifiedBreed: 'GIR',
  confidence: 96.4,
  analyzedImageUrl: '/images/cow_gir.jpg',
  timestamp: 'Just now',
  alternatives: [
    { name: 'Sahiwal', confidence: 2.1 },
    { name: 'Red Sindhi', confidence: 1.5 },
    { name: 'Tharparkar', confidence: 0.6 },
    { name: 'Kankrej', confidence: 0.4 },
  ],
  featureAnnotations: [
    {
      id: 'f1',
      label: 'PROMINENT HUMP',
      description: 'Massive convex dorsal hump characteristic of Bos indicus Zebu breeds.',
      xPercentage: 35,
      yPercentage: 24,
    },
    {
      id: 'f2',
      label: 'PENDULOUS EARS',
      description: 'Long leaf-like drooping ears folding over at the tip for heat regulation.',
      xPercentage: 23,
      yPercentage: 32,
    },
    {
      id: 'f3',
      label: 'COAT PATTERN',
      description: 'Distinctive speckled reddish-brown pigmented hide with sweat gland density.',
      xPercentage: 58,
      yPercentage: 42,
    },
    {
      id: 'f4',
      label: 'BODY STRUCTURE',
      description: 'Deep barrel-chest with loose dewlap skin optimized for tropical heat endurance.',
      xPercentage: 45,
      yPercentage: 62,
    },
  ],
  characteristics: {
    origin: 'Gujarat, India',
    averageWeight: '350–500 kg',
    milkProduction: 'High (12–20 L/day)',
    heatTolerance: 'Excellent (up to 48°C)',
    description:
      'The Gir is an iconic zebu breed from Gujarat. Known for its docility, high butterfat milk production, tick resistance, and extreme tropical climate adaptability.',
  },
};

export const sampleSahiwalResult: BreedAnalysisResult = {
  modelAvailable: true,
  inferenceStatus: 'COMPLETED',
  identifiedBreed: 'SAHIWAL',
  confidence: 94.8,
  analyzedImageUrl: '/images/cow_sahiwal.jpg',
  timestamp: 'Just now',
  alternatives: [
    { name: 'Red Sindhi', confidence: 3.2 },
    { name: 'Gir', confidence: 1.2 },
    { name: 'Tharparkar', confidence: 0.5 },
    { name: 'Rathi', confidence: 0.3 },
  ],
  featureAnnotations: [
    {
      id: 'sf1',
      label: 'WELL-DEVELOPED HUMP',
      description: 'Symmetrical muscular crest along thoracic vertebrae.',
      xPercentage: 38,
      yPercentage: 26,
    },
    {
      id: 'sf2',
      label: 'MEDIUM DEWLAP',
      description: 'Voluminous pendulous skin folds extending down neck.',
      xPercentage: 32,
      yPercentage: 45,
    },
    {
      id: 'sf3',
      label: 'REDDISH COAT',
      description: 'Uniform reddish-brown skin pigmentation.',
      xPercentage: 55,
      yPercentage: 48,
    },
  ],
  characteristics: {
    origin: 'Punjab / Sindh',
    averageWeight: '400–550 kg',
    milkProduction: 'High (14–22 L/day)',
    heatTolerance: 'Excellent',
    description:
      'Sahiwal is one of the premier zebu dairy breeds, renowned for high butterfat content and tick resistance.',
  },
};

export const sampleHolsteinResult: BreedAnalysisResult = {
  modelAvailable: true,
  inferenceStatus: 'COMPLETED',
  identifiedBreed: 'HOLSTEIN FRIESIAN',
  confidence: 98.2,
  analyzedImageUrl: '/images/cow_holstein.jpg',
  timestamp: 'Just now',
  alternatives: [
    { name: 'British Friesian', confidence: 1.1 },
    { name: 'Ayrshire', confidence: 0.4 },
    { name: 'Jersey', confidence: 0.2 },
  ],
  featureAnnotations: [
    {
      id: 'hf1',
      label: 'BLACK & WHITE PATTERN',
      description: 'Classic high-contrast piebald color markings.',
      xPercentage: 45,
      yPercentage: 35,
    },
    {
      id: 'hf2',
      label: 'STRAIGHT BACKLINE',
      description: 'Level top line without zebu humping.',
      xPercentage: 42,
      yPercentage: 25,
    },
    {
      id: 'hf3',
      label: 'LARGE UDDER CAPACITY',
      description: 'High capacity dairy conformation.',
      xPercentage: 32,
      yPercentage: 65,
    },
  ],
  characteristics: {
    origin: 'Netherlands / Germany',
    averageWeight: '580–750 kg',
    milkProduction: 'Very High (25–35 L/day)',
    heatTolerance: 'Moderate',
    description:
      'World-famous dairy breed distinguished by black and white un-pigmented hide and maximum liquid milk volume.',
  },
};

export const sampleImagesList: SampleImage[] = [
  {
    id: 'sample-gir',
    name: 'Gir Cattle (Gujarat)',
    breedName: 'Gir',
    imageUrl: '/images/cow_gir.jpg',
    result: sampleGirResult,
  },
  {
    id: 'sample-sahiwal',
    name: 'Sahiwal Cattle',
    breedName: 'Sahiwal',
    imageUrl: '/images/cow_sahiwal.jpg',
    result: sampleSahiwalResult,
  },
  {
    id: 'sample-holstein',
    name: 'Holstein Friesian',
    breedName: 'Holstein',
    imageUrl: '/images/cow_holstein.jpg',
    result: sampleHolsteinResult,
  },
];
