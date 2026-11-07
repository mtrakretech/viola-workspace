/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  id?: string;
  hoverEffect?: boolean;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  id,
  hoverEffect = false,
}) => {
  return (
    <div
      id={id}
      className={`glass-panel rounded-2xl p-6 md:p-8 transition-all duration-300 ${
        hoverEffect ? 'hover:shadow-lg hover:shadow-viola-gold/10 hover:-translate-y-0.5' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};
