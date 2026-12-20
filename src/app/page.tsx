import Navigation from './landing/components/Navigation';
import FeaturesSection from './landing/components/FeaturesSection';
import LocationSection from './landing/components/LocationSection';
import MeetupSection from './landing/components/MeetupSection';
import HeroSlider from './landing/components/HeroSlider';
import CustomerReviews from './landing/components/CustomerReviews';
import FaqSection from './landing/components/FaqSection';
import {
  BrandSelectionProvider,
  LandingBrandsSection,
  LandingFooter,
} from './landing/components/BrandSelectionProvider';

const SLIDES = [
  {
    id: 1,
    image:
      'https://res.cloudinary.com/divdl3sad/image/upload/v1769437584/Gemini_Generated_Image_oz2asxoz2asxoz2a_hzeyaj.png',
    title: 'Quality Batteries',
    subtitle: 'Trusted Power Solutions for Dera Ghazi Khan',
    description:
      'Your local battery specialist offering genuine products at competitive prices. Visit our shop at General Bus Stand for expert advice and the best deals.',
  },
  {
    id: 2,
    image:
      'https://res.cloudinary.com/divdl3sad/image/upload/v1769437289/Gemini_Generated_Image_djh63edjh63edjh6_gntnqv.png',
    title: 'Authorized Dealership',
    subtitle: 'Authorized Dealer of Fujika & Exide',
    description:
      'Official authorized dealer for Fujika and Exide. We also carry genuine Osaka, AGS, Phoenix, Daewoo, Volta, Alaska, Power Plus & Bridge Power with official manufacturer warranty.',
  },
  {
    id: 3,
    image:
      'https://res.cloudinary.com/divdl3sad/image/upload/v1769434960/some-electronic-parts-process-repairing-car-after-accident-man-working-with-engine-hood_pdnr2v.jpg',
    title: 'Expert Service',
    subtitle: 'Free Testing & Installation',
    description:
      'Professional battery testing, installation, and maintenance services. Our experienced team ensures you get the right battery for your needs.',
  },
];

export default function Home() {
  return (
    <BrandSelectionProvider>
      <a
        href='#main-content'
        className='sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-blue-600 focus:px-4 focus:py-2 focus:text-white focus:shadow-lg'
      >
        Skip to main content
      </a>

      <Navigation />

      <main id='main-content' className='min-h-screen'>
        <section
          id='hero-section'
          className='relative h-screen'
          aria-label='Hero Section'
        >
          <HeroSlider slides={SLIDES} />
        </section>

        <section id='features-section' aria-label='Features Section'>
          <FeaturesSection />
        </section>

        <section id='brands-section' aria-label='Products Section'>
          <LandingBrandsSection />
        </section>

        <CustomerReviews />

        <MeetupSection />

        <FaqSection />

        <LocationSection />
      </main>

      <LandingFooter />
    </BrandSelectionProvider>
  );
}
