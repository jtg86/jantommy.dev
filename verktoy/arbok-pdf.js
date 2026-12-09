// Samler pdf-lib og fontkit i public/arbok/pdf.js, som både nettleseren og verktoy/arbok.mjs laster.
// Bygg filen på nytt med npm run arbok:pdf når en av pakkene oppgraderes.
export {
    PDFDocument, clip, degrees, endPath, popGraphicsState, pushGraphicsState, rectangle, rgb, setCharacterSpacing
} from 'pdf-lib';
export { default as fontkit } from '@pdf-lib/fontkit';
