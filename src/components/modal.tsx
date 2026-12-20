'use client';

import React, { FunctionComponent, ReactNode } from 'react';
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from '@headlessui/react';
import { HiX } from 'react-icons/hi';

interface ModalProps {
  isOpen: boolean;
  onOpen?: () => void;
  onClose?: () => void;
  children: ReactNode;
  title?: ReactNode;
  dialogPanelClass?: string;
  parentClass?: string;
  preventBackdropClose?: boolean;
  size?: 'large' | 'medium' | 'small';
  dynamicHeight?: boolean;
  fullScreenOnMobile?: boolean;
}

const sizeClasses = {
  small: 'max-w-[95vw] sm:max-w-md',
  medium: 'max-w-[95vw] sm:max-w-2xl md:max-w-3xl',
  large: 'max-w-[95vw] sm:max-w-4xl md:max-w-6xl lg:max-w-7xl',
};

const Modal: FunctionComponent<ModalProps> = ({
  isOpen,
  onClose,
  children,
  title = 'Modal Title' as ReactNode,
  dialogPanelClass,
  parentClass,
  preventBackdropClose = false,
  size = 'medium',
  dynamicHeight = false,
  fullScreenOnMobile = false,
}) => {
  const defaultPanelClass = `flex flex-col overflow-hidden w-full ${sizeClasses[size]} ${
    fullScreenOnMobile ? 'h-full sm:h-auto sm:rounded-lg' : 'rounded-lg'
  } shadow-2xl bg-white transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0`;
  const heightClass = dynamicHeight ? 'max-h-[95vh]' : 'max-h-[90vh]';
  const containerClass = fullScreenOnMobile
    ? 'fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4'
    : 'fixed inset-0 flex items-center justify-center p-2 sm:p-4';

  const canClose = Boolean(onClose) && !preventBackdropClose;

  return (
    <Dialog
      open={isOpen}
      onClose={canClose && onClose ? onClose : () => {}}
      className='relative z-50'
    >
      {/* Backdrop */}
      <DialogBackdrop
        transition
        className='fixed inset-0 bg-black/50 transition duration-200 ease-out data-[closed]:opacity-0'
      />

      {/* Full-screen container to center the panel */}
      <div className={containerClass}>
        <DialogPanel
          transition
          className={`${defaultPanelClass} ${dialogPanelClass || ''} ${heightClass}`}
        >
          {/* Header */}
          {title && (
            <div
              className='flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 bg-gradient-to-r from-blue-900 via-blue-700 to-blue-600 px-3 py-4 shadow-lg sm:px-4 sm:py-5 md:px-6'
              style={{
                background:
                  'linear-gradient(to right, rgb(30, 58, 138), rgb(29, 78, 216), rgb(37, 99, 235))',
              }}
            >
              <DialogTitle
                className='text-sm font-bold leading-5 text-white drop-shadow-sm sm:text-base sm:leading-6 md:text-xl md:leading-6'
                style={{ color: '#ffffff' }}
              >
                {title}
              </DialogTitle>
              {canClose && onClose && (
                <button
                  type='button'
                  onClick={onClose}
                  aria-label='Close modal'
                  className='rounded-full p-1.5 text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white'
                >
                  <HiX className='h-5 w-5' aria-hidden='true' />
                </button>
              )}
            </div>
          )}

          {/* Content */}
          <div
            className={`${parentClass || 'px-3 py-2 sm:px-4 sm:py-3 md:px-6'} min-h-0 flex-1 overflow-y-auto`}
          >
            {children}
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
};

export default Modal;
