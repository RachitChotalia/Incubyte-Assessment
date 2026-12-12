import {
  DramaIcon,
  MusicIcon,
  PresentationIcon,
  SparklesIcon,
  TrophyIcon,
} from '../../components/ui/Icons.jsx';

const CATEGORY_THEMES = {
  concert: {
    pillClass: 'bg-[#F09D2B]/14 text-[#F7B14A] ring-[#F09D2B]/30',
    iconClass: 'text-[#F09D2B]',
    stageAccent: '#F09D2B',
    stageSecondary: '#C8523B',
    stageBg: '#16110E',
    subtitle: 'Acoustic Rooms & Nocturnal Sound',
    Icon: MusicIcon,
  },
  conference: {
    pillClass: 'bg-[rgba(243,239,230,0.09)] text-[#F3EFE6] ring-[rgba(243,239,230,0.22)]',
    iconClass: 'text-[#C6C0B4]',
    stageAccent: '#D99B38',
    stageSecondary: '#F3EFE6',
    stageBg: '#141312',
    subtitle: 'Keynotes & Cultural Forums',
    Icon: PresentationIcon,
  },
  sports: {
    pillClass: 'bg-[#4ADE80]/12 text-[#4ADE80] ring-[#4ADE80]/28',
    iconClass: 'text-[#4ADE80]',
    stageAccent: '#3CA37C',
    stageSecondary: '#F09D2B',
    stageBg: '#0E1512',
    subtitle: 'Floodlit Arenas & Fixtures',
    Icon: TrophyIcon,
  },
  theatre: {
    pillClass: 'bg-[#EF5350]/14 text-[#FF8A80] ring-[#EF5350]/28',
    iconClass: 'text-[#EF5350]',
    stageAccent: '#DF5E46',
    stageSecondary: '#F09D2B',
    stageBg: '#18100F',
    subtitle: 'Proscenium & Premieres',
    Icon: DramaIcon,
  },
};

const DEFAULT_THEME = {
  pillClass: 'bg-white/6 text-[#C6C0B4] ring-white/14',
  iconClass: 'text-[#F09D2B]',
  stageAccent: '#F09D2B',
  stageSecondary: '#C6C0B4',
  stageBg: '#161412',
  subtitle: 'Curated Live Presentation',
  Icon: SparklesIcon,
};

export function getCategoryTheme(category) {
  const key = String(category ?? '').trim().toLowerCase();
  return CATEGORY_THEMES[key] || DEFAULT_THEME;
}
