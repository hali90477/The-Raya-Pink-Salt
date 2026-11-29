import React, { useEffect, useState } from 'react';
import { LoadingScreen } from './LoadingScreen';

interface LoadingOverlayProps {
  children: React.ReactNode;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ children }) => {
  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    setIsTransitioning(true);
    const timer = setTimeout(() => {
      setIsTransitioning(false);
    }, 350);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      {isTransitioning && (
        <div className="fixed inset-0 z-50 transition-opacity duration-300">
          <LoadingScreen fullScreen label="Loading THE RAYA..." />
        </div>
      )}
      {children}
    </>
  );
};
