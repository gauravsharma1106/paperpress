'use client';

import React from 'react';
import katex from 'katex';

interface MathRendererProps {
  text: string;
  className?: string;
}

export const MathRenderer: React.FC<MathRendererProps> = ({ text, className = '' }) => {
  if (!text) return null;

  // Split text by $...$ inline math delimiters
  // If there are no $ delimiters, check if text has standalone LaTeX backslashes like \frac, \sqrt, \Omega
  const hasDollarMath = text.includes('$');
  
  if (hasDollarMath) {
    const parts = text.split(/(\$[^$]+\$)/g);
    return (
      <span className={className}>
        {parts.map((part, index) => {
          if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
            const math = part.slice(1, -1);
            try {
              const html = katex.renderToString(math, {
                throwOnError: false,
                displayMode: false,
              });
              return (
                <span
                  key={index}
                  dangerouslySetInnerHTML={{ __html: html }}
                  className="inline-math mx-0.5"
                />
              );
            } catch {
              return <span key={index}>{part}</span>;
            }
          }
          return <span key={index}>{part}</span>;
        })}
      </span>
    );
  }

  // If no dollar signs, check if there are LaTeX-like expressions (e.g. \frac{a}{b}, \sqrt{2}, \Omega)
  const containsLatex = /\\[a-zA-Z]+|\^\{|\_\{/.test(text);
  if (containsLatex) {
    // Attempt to parse words or tokens with backslashes
    const tokens = text.split(/(\\[a-zA-Z]+(?:\{[^}]*\}|\^[0-9a-zA-Z]|\_[0-9a-zA-Z])*|\^[0-9a-zA-Z]|\_[0-9a-zA-Z])/g);
    return (
      <span className={className}>
        {tokens.map((token, index) => {
          if (/^\\[a-zA-Z]+|\^|\_/.test(token)) {
            try {
              const html = katex.renderToString(token, {
                throwOnError: false,
                displayMode: false,
              });
              return (
                <span
                  key={index}
                  dangerouslySetInnerHTML={{ __html: html }}
                  className="inline-math mx-0.5"
                />
              );
            } catch {
              return <span key={index}>{token}</span>;
            }
          }
          return <span key={index}>{token}</span>;
        })}
      </span>
    );
  }

  return <span className={className}>{text}</span>;
};
