// src/features/warranty-management/ui/WarrantySearch.tsx

import React, {
  useState,
  useOptimistic,
  useActionState,
  useEffect,
  startTransition,
  useRef,
} from 'react';
import { toast } from 'react-toastify';
import { FaCamera, FaImage, FaSearch } from 'react-icons/fa';
import { WarrantyApi } from '@/entities/warranty/api/warrantyApi';
import { SearchInput } from '@/shared/ui/SearchInput';
import { HistoryChips } from '@/shared/ui/HistoryChips';
import Button from '@/components/button';
import WarrantyDetailsWrapper from '@/components/warranty/WarrantyDetailsWrapper';
import { getScannedCodes } from '../lib/scannedCodes';

interface WarrantySearchProps {
  onSearchResult: (result: any) => void;
  className?: string;
}

interface Suggestion {
  code: string;
  invoiceNo: string;
  customerName: string;
}

interface ScannedCodeReview {
  code: string;
  status: 'checking' | 'found' | 'not-found' | 'error';
  result?: any;
}

export const WarrantySearch: React.FC<WarrantySearchProps> = ({
  onSearchResult,
  className = '',
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isReviewingCodes, setIsReviewingCodes] = useState(false);
  const [scannedCodeReviews, setScannedCodeReviews] = useState<
    ScannedCodeReview[]
  >([]);
  const [scannedLines, setScannedLines] = useState<
    { text: string; confidence: number }[]
  >([]);
  const [scanTime, setScanTime] = useState<number | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  const scanImage = async (image: Blob) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type)) {
      toast.error('Use a JPEG, PNG or WebP image.');
      return;
    }
    if (image.size > 4 * 1024 * 1024) {
      toast.error(
        'Image exceeds 4 MB. Crop or resize it to the warranty code.'
      );
      return;
    }
    setIsScanning(true);
    setScannedLines([]);
    setScannedCodeReviews([]);
    setScanTime(null);
    setSearchTerm('');
    onSearchResult(null);
    try {
      const response = await fetch('/api/warranty/scan', {
        method: 'POST',
        headers: { 'Content-Type': image.type },
        body: image,
        signal: AbortSignal.timeout(35_000),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Could not scan this image.');
      }
      setScannedLines(result.lines);
      setScanTime(result.elapsedMs);
      if (!result.lines.length) {
        toast.info('No text found. Move closer to the code and avoid glare.');
        return;
      }
      const codes = getScannedCodes(result.lines);
      if (!codes.length) {
        toast.info(
          'No warranty codes found. Select the text and enter a code manually.'
        );
        return;
      }
      if (codes.length === 1) setSearchTerm(codes[0]);
      setScannedCodeReviews(
        codes.map((code) => ({ code, status: 'checking' }))
      );
      setIsReviewingCodes(true);
      toast.info(`Checking all ${codes.length} suggested warranty codes…`);

      // Limit concurrent lookups because unmatched codes also check warranty history.
      let nextIndex = 0;
      const checkNextCode = async () => {
        while (nextIndex < codes.length) {
          const code = codes[nextIndex++];
          try {
            const searchResult = await WarrantyApi.searchWarranty(code);
            const found = Boolean(
              searchResult && (searchResult.success || searchResult.warranty)
            );
            setScannedCodeReviews((previous) =>
              previous.map((review) =>
                review.code === code
                  ? {
                      code,
                      status: found ? 'found' : 'not-found',
                      result: found ? searchResult : undefined,
                    }
                  : review
              )
            );
          } catch {
            setScannedCodeReviews((previous) =>
              previous.map((review) =>
                review.code === code ? { code, status: 'error' } : review
              )
            );
          }
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(3, codes.length) }, () => checkNextCode())
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not scan this image.'
      );
    } finally {
      setIsScanning(false);
      setIsReviewingCodes(false);
    }
  };

  const handleImageScan = (event: React.ChangeEvent<HTMLInputElement>) => {
    const image = event.target.files?.[0];
    event.target.value = '';
    if (image) void scanImage(image);
  };

  useEffect(() => {
    if (!cameraOpen) return;
    let cancelled = false;

    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        cameraStreamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => {
        if (!cancelled)
          setCameraError(
            'Camera unavailable. Check permission or upload an image.'
          );
      });

    return () => {
      cancelled = true;
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    };
  }, [cameraOpen]);

  const capturePhoto = async () => {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const image = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9)
    );
    setCameraOpen(false);
    if (image) void scanImage(image);
  };

  // Optimistic updates for search history
  const [optimisticSearches, addOptimisticSearch] = useOptimistic(
    searchHistory,
    (state, newSearch: string) => [newSearch, ...state.slice(0, 9)]
  );

  // useActionState for form handling
  const [searchState, searchAction, isPending] = useActionState(
    async (prevState: any, formData: FormData) => {
      const warrantyCode = formData.get('warrantyCode') as string;
      const trimmedSearchTerm = warrantyCode?.trim();

      if (!trimmedSearchTerm) {
        toast.error('Please enter a warranty code');
        return { error: 'Please enter a warranty code' };
      }

      try {
        // Add to search history optimistically
        addOptimisticSearch(trimmedSearchTerm);

        const result = await WarrantyApi.searchWarranty(trimmedSearchTerm);

        if (result && (result.success || result.warranty)) {
          onSearchResult(result);
          setSearchHistory((prev) => [trimmedSearchTerm, ...prev.slice(0, 9)]);
          return { success: true, data: result };
        } else {
          // Check if database is empty by trying to find any invoice
          const testResponse = await fetch('/api/invoices');
          const testInvoices = await testResponse.json();

          if (
            testInvoices.success &&
            Array.isArray(testInvoices.data) &&
            testInvoices.data.length > 0
          ) {
            const hasWarrantyCodes = testInvoices.data.some(
              (invoice: any) =>
                invoice.products &&
                Array.isArray(invoice.products) &&
                invoice.products.some((product: any) => product.warrentyCode)
            );
          }

          // Only show error toast if result doesn't have data
          if (!result.data) {
            toast.error(result?.error || 'No warranty found');
          }
          onSearchResult(result);
          return { error: result?.error || 'No warranty found' };
        }
      } catch (error) {
        console.error('Error searching warranty:', error);
        toast.error('Error searching warranty');
        onSearchResult({ success: false, error: 'Error searching warranty' });
        return { error: 'Error searching warranty' };
      }
    },
    null
  );

  // Handle quick search from history
  const handleQuickSearch = async (code: string) => {
    setSearchTerm(code);

    try {
      const result = await WarrantyApi.searchWarranty(code);

      if (result && result.success) {
        onSearchResult(result);
        startTransition(() => {
          addOptimisticSearch(code);
        });
        setSearchHistory((prev) => [code, ...prev.slice(0, 9)]);
      } else {
        toast.error(result?.error || 'No warranty found');
        onSearchResult(result);
      }
    } catch (error) {
      console.error('Error searching warranty:', error);
      toast.error('Error searching warranty');
      onSearchResult({ success: false, error: 'Error searching warranty' });
    }
  };

  // Clear search history
  const clearSearchHistory = () => {
    setSearchHistory([]);
    toast.success('Search history cleared');
  };

  // Fetch autocomplete suggestions with debounce
  useEffect(() => {
    const DEBOUNCE_DELAY = 300;

    const fetchSuggestions = async () => {
      if (searchTerm.length >= 2) {
        try {
          const response = await fetch(
            `/api/warranty/autocomplete?q=${encodeURIComponent(searchTerm)}`
          );
          const data = await response.json();
          if (data.suggestions) {
            setSuggestions(data.suggestions);
            setShowSuggestions(true);
          }
        } catch (error) {
          console.error('Error fetching suggestions:', error);
        }
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    };

    const debounceTimer = setTimeout(fetchSuggestions, DEBOUNCE_DELAY);
    return () => clearTimeout(debounceTimer);
  }, [searchTerm]);

  // Handle suggestion click
  const handleSuggestionClick = (code: string, e?: React.MouseEvent) => {
    e?.preventDefault();
    setSearchTerm(code);
    setShowSuggestions(false);
    handleQuickSearch(code);
  };

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Search Form */}
      <form
        action={searchAction}
        className='relative grid grid-cols-2 gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto_auto] md:items-end'
      >
        <div
          className='relative col-span-2 min-w-0 md:col-span-1'
          ref={dropdownRef}
        >
          <label
            htmlFor='warranty-code'
            className='mb-2 block text-sm font-semibold text-slate-700'
          >
            Warranty or serial code
          </label>
          <SearchInput
            id='warranty-code'
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder='e.g. ABC-1234567'
            name='warrantyCode'
            disabled={isPending || isScanning || isReviewingCodes}
            inputClassName='pr-3'
            autoComplete='off'
          />
          {/* Autocomplete Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className='absolute left-0 right-0 top-full z-50 mt-1 max-h-96 overflow-y-auto rounded-md border border-secondary-300 bg-white shadow-lg'>
              {suggestions.map((suggestion, index) => (
                <div
                  key={index}
                  onClick={(e) => handleSuggestionClick(suggestion.code, e)}
                  className='cursor-pointer border-b border-secondary-100 px-4 py-2 last:border-b-0 hover:bg-secondary-100'
                >
                  <div className='font-medium text-secondary-900'>
                    {suggestion.code}
                  </div>
                  <div className='text-xs text-secondary-500'>
                    Invoice: {suggestion.invoiceNo} - {suggestion.customerName}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <Button
          type='submit'
          variant='fill'
          text={isPending ? 'Searching...' : 'Check warranty'}
          icon={<FaSearch />}
          isPending={isPending}
          disabled={isPending || isScanning || isReviewingCodes}
          className='col-span-2 h-12 w-full rounded-xl md:col-span-1 md:min-w-36'
        />
        <input
          ref={imageInputRef}
          type='file'
          accept='image/jpeg,image/png,image/webp'
          onChange={handleImageScan}
          className='hidden'
          aria-label='Take or upload a warranty card photo'
        />
        <Button
          type='button'
          variant='outline'
          text='Camera'
          icon={<FaCamera />}
          disabled={isPending || isScanning || isReviewingCodes}
          className='h-12 min-w-0 w-full whitespace-nowrap rounded-xl border-slate-200 px-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 sm:px-4 sm:text-sm'
          onClick={() => {
            if (!navigator.mediaDevices?.getUserMedia) {
              toast.error(
                'Camera access requires a secure connection. Upload an image instead.'
              );
              return;
            }
            setCameraError('');
            setCameraOpen(true);
          }}
        />
        <Button
          type='button'
          variant='outline'
          text='Upload'
          icon={<FaImage />}
          disabled={isPending || isScanning || isReviewingCodes}
          className='h-12 min-w-0 w-full whitespace-nowrap rounded-xl border-slate-200 px-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 sm:px-4 sm:text-sm'
          onClick={() => imageInputRef.current?.click()}
        />
      </form>

      {isScanning && <p role='status'>Reading image with RapidOCR…</p>}
      {isReviewingCodes && (
        <p role='status'>Checking every suggested warranty code…</p>
      )}
      {scannedLines.length > 0 && (
        <div className='space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5'>
          <p className='text-sm leading-6 text-slate-600'>
            Suggested codes are checked automatically. You can still select or
            correct a code and search manually. OCR processing: {scanTime} ms
            (excludes upload).
          </p>
          <div className='flex flex-wrap gap-2'>
            {getScannedCodes(scannedLines).map((code) => (
              <Button
                key={code}
                type='button'
                variant='outline'
                text={code}
                disabled={isPending || isScanning || isReviewingCodes}
                className='min-h-10 rounded-xl border-slate-200 bg-white font-mono text-xs shadow-sm sm:text-sm'
                onClick={() => {
                  setSearchTerm(code);
                  setShowSuggestions(false);
                }}
              />
            ))}
          </div>
          {scannedCodeReviews.length > 0 && (
            <div className='space-y-3' aria-label='Suggested code review results'>
              {scannedCodeReviews.map((review) => (
                <section
                  key={review.code}
                  className='space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4'
                >
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <h3 className='break-all font-mono text-sm font-semibold text-slate-900 sm:text-base'>
                      {review.code}
                    </h3>
                    <span
                      className={`text-sm ${
                        review.status === 'found'
                          ? 'text-green-700'
                          : review.status === 'error'
                            ? 'text-red-600'
                            : 'text-secondary-600'
                      }`}
                    >
                      {review.status === 'checking' && 'Checking…'}
                      {review.status === 'found' && 'Warranty found'}
                      {review.status === 'not-found' && 'No warranty found'}
                      {review.status === 'error' && 'Could not check this code'}
                    </span>
                  </div>
                  {review.status === 'found' && review.result && (
                    <WarrantyDetailsWrapper
                      warranty={review.result.data || review.result}
                    />
                  )}
                </section>
              ))}
            </div>
          )}
          <details>
            <summary className='cursor-pointer text-sm font-semibold text-slate-600'>
              All detected text
            </summary>
            <pre className='mt-3 whitespace-pre-wrap break-words rounded-xl bg-white p-3 text-sm text-slate-700'>
              {scannedLines.map((line) => line.text).join('\n')}
            </pre>
          </details>
        </div>
      )}

      {cameraOpen && (
        <div
          role='dialog'
          aria-modal='true'
          aria-labelledby='camera-title'
          className='fixed inset-0 z-[100] h-[100dvh] w-screen overflow-hidden bg-black'
        >
          {!cameraError && (
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className='absolute inset-0 h-full w-full object-cover'
            />
          )}
          <header className='absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/75 to-transparent px-4 pb-8 pt-[calc(env(safe-area-inset-top)+1rem)] text-white'>
            <h2 id='camera-title' className='text-lg font-semibold'>
              Capture warranty card
            </h2>
          </header>
          {cameraError && (
            <p
              role='alert'
              className='absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-sm text-white'
            >
              {cameraError}
            </p>
          )}
          <div className='absolute inset-x-0 bottom-0 z-10 flex justify-center gap-3 bg-gradient-to-t from-black/75 to-transparent px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-12'>
            <Button
              type='button'
              variant='outline'
              text='Cancel'
              onClick={() => setCameraOpen(false)}
            />
            {!cameraError && (
              <Button
                type='button'
                variant='fill'
                text='Capture and scan'
                icon={<FaCamera />}
                onClick={capturePhoto}
              />
            )}
          </div>
        </div>
      )}

      {/* Search History */}
      <HistoryChips
        searches={optimisticSearches}
        onChipClick={handleQuickSearch}
        onClearAll={clearSearchHistory}
        className='mt-5 border-slate-100'
      />
    </div>
  );
};
