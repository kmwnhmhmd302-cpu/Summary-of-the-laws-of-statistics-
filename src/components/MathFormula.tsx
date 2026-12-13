import { useMemo } from 'react';
import katex from 'katex';

interface MathFormulaProps {
  latex: string;
  block?: boolean;
  className?: string;
}

/**
 * Renders a LaTeX expression safely with KaTeX inside an LTR-isolated wrapper
 * so signs, fractions, subscripts, and brackets never invert inside RTL Arabic prose.
 */
export function MathFormula({ latex, block = false, className = '' }: MathFormulaProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode: block,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return latex;
    }
  }, [latex, block]);

  if (block) {
    return (
      <div
        dir="ltr"
        className={`math-ltr my-2 overflow-x-auto py-1 text-center ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      dir="ltr"
      className={`math-ltr inline-block align-middle ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Renders mixed Arabic text containing inline $...$ LaTeX segments safely.
 */
export function RichMathText({ text, className = '' }: { text: string; className?: string }) {
  const parts = useMemo(() => {
    const tokens: Array<{ type: 'text' | 'math'; content: string }> = [];
    const regex = /\$([^$]+)\$/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null = null;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({ type: 'text', content: text.slice(lastIndex, match.index) });
      }
      tokens.push({ type: 'math', content: match[1] });
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      tokens.push({ type: 'text', content: text.slice(lastIndex) });
    }
    return tokens;
  }, [text]);

  return (
    <span className={className}>
      {parts.map((part, idx) =>
        part.type === 'math' ? (
          <MathFormula key={idx} latex={part.content} />
        ) : (
          <span key={idx}>{part.content}</span>
        )
      )}
    </span>
  );
}
