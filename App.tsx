import React, { useState, useEffect, useCallback, useRef } from 'react';
import { convertDocumentToData } from './services/gemini';
import { UploadIcon, PdfFileIcon, DownloadIcon, ExcelFileIcon, ErrorIcon, ImageIcon } from './components/icons';
import { Loader } from './components/Loader';

// This makes TypeScript aware of the global variables from the CDN scripts
declare const pdfjsLib: any;
declare const XLSX: any;

const ACCEPTED_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE_SIZE_MB = 20;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const FileUploadArea: React.FC<{ onFileSelect: (file: File) => void, onError: (message: string) => void }> = ({ onFileSelect, onError }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };
  
  const processFile = (file: File | undefined) => {
    if (!file) return;

    if (!ACCEPTED_FILE_TYPES.includes(file.type)) {
      onError(`Invalid file type. Please upload a PDF, PNG, JPG, or JPEG.`);
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      onError(`File is too large. Maximum size is ${MAX_FILE_SIZE_MB} MB.`);
      return;
    }
    onFileSelect(file);
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    processFile(e.dataTransfer.files?.[0]);
  };
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    processFile(e.target.files?.[0]);
  };

  const onAreaClick = () => {
    inputRef.current?.click();
  };

  return (
    <div
      onClick={onAreaClick}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="w-full cursor-pointer bg-slate-700/50 border-2 border-dashed border-slate-500 rounded-xl p-8 text-center transition-all duration-300 hover:border-brand-primary hover:bg-slate-700"
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg"
        className="hidden"
        onChange={handleFileChange}
      />
      <div className="flex flex-col items-center justify-center text-slate-400">
        <UploadIcon className="w-12 h-12 mb-4 text-slate-500" />
        <p className="text-lg font-semibold text-slate-300">
          <span className="text-brand-primary">Click to upload</span> or drag and drop
        </p>
        <p className="text-sm">PDF, PNG, JPG, or JPEG (Max {MAX_FILE_SIZE_MB}MB)</p>
      </div>
    </div>
  );
};

const FileInfo: React.FC<{ file: File, onClear: () => void }> = ({ file, onClear }) => (
  <div className="w-full bg-slate-700/50 border border-slate-600 rounded-xl p-4 flex items-center justify-between">
    <div className="flex items-center gap-3 min-w-0">
      {file.type.startsWith('image/') ? (
        <ImageIcon className="w-10 h-10 text-blue-400 flex-shrink-0" />
      ) : (
        <PdfFileIcon className="w-10 h-10 text-red-400 flex-shrink-0" />
      )}
      <div className="flex flex-col text-left min-w-0">
          <span className="font-medium text-slate-200 truncate">{file.name}</span>
          <span className="text-xs text-slate-400">Ready to convert</span>
      </div>
    </div>
    <button onClick={onClear} className="text-slate-400 hover:text-white transition-colors text-xs font-semibold flex-shrink-0 ml-2">
      CLEAR
    </button>
  </div>
);

const ErrorDisplay: React.FC<{ message: string }> = ({ message }) => (
    <div className="w-full bg-red-900/50 border border-red-700 rounded-lg p-3 flex items-center gap-3 text-red-300">
        <ErrorIcon className="w-5 h-5 flex-shrink-0" />
        <span className="text-sm">{message}</span>
    </div>
);

const OutputFormatSelector: React.FC<{ format: 'csv' | 'excel'; setFormat: (format: 'csv' | 'excel') => void; }> = ({ format, setFormat }) => (
    <div className="w-full text-left">
        <label className="text-sm font-medium text-slate-300 mb-2 block">Output Format</label>
        <div className="flex items-center bg-slate-700 rounded-lg p-1">
            <button
                onClick={() => setFormat('csv')}
                className={`w-1/2 py-2 rounded-md text-sm font-semibold transition-colors ${format === 'csv' ? 'bg-brand-primary text-white' : 'text-slate-300 hover:bg-slate-600'}`}
                aria-pressed={format === 'csv'}
            >
                CSV
            </button>
            <button
                onClick={() => setFormat('excel')}
                className={`w-1/2 py-2 rounded-md text-sm font-semibold transition-colors ${format === 'excel' ? 'bg-brand-primary text-white' : 'text-slate-300 hover:bg-slate-600'}`}
                aria-pressed={format === 'excel'}
            >
                Excel (.xlsx)
            </button>
        </div>
    </div>
);


export default function App() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [conversionResult, setConversionResult] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [loaderMessage, setLoaderMessage] = useState<string>('');
  const [outputFormat, setOutputFormat] = useState<'csv' | 'excel'>('csv');

  useEffect(() => {
    if (typeof pdfjsLib !== 'undefined') {
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.2.677/pdf.worker.min.mjs`;
    }
  }, []);
  
  const clearState = useCallback(() => {
    setSelectedFile(null);
    setConversionResult(null);
    setError(null);
  },[]);


  const handleFileSelect = (file: File) => {
    clearState();
    setSelectedFile(file);
  };

  const parsePdf = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = async (event) => {
            if (!event.target?.result) {
                return reject(new Error("Failed to read file."));
            }
            try {
                const pdf = await pdfjsLib.getDocument(event.target.result).promise;
                let fullText = "";
                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const textContent = await page.getTextContent();
                    // Basic check to see if there's meaningful text content
                    if (textContent.items.length === 0) continue;
                    const pageText = textContent.items.map((item: any) => item.str).join(" ");
                    fullText += pageText + "\n\n";
                }
                resolve(fullText);
            } catch (error) {
                console.error("Error parsing PDF:", error);
                reject(new Error("Could not parse PDF. It may be corrupted."));
            }
        };
        reader.onerror = () => reject(new Error("Error reading file."));
        reader.readAsArrayBuffer(file);
    });
  };

   const fileToGenerativePart = (file: File): Promise<{ data: string; mimeType: string; }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // result is a data URL like "data:image/png;base64,iVBORw0KGgo..."
        // We need to extract the base64 part
        const data = result.split(',')[1];
        resolve({ data, mimeType: file.type });
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const handleConvert = async () => {
    if (!selectedFile) {
      setError("Please select a file first.");
      return;
    }
    setLoaderMessage('Reading your file...');
    setIsLoading(true);
    setError(null);
    setConversionResult(null);

    try {
      let result;
      if (selectedFile.type === 'application/pdf') {
        let pdfText = '';
        try {
            pdfText = await parsePdf(selectedFile);
        } catch (e) {
            console.warn("Text extraction failed, falling back to image-based analysis.");
        }

        if (pdfText.trim().length < 100) { // Fallback if text is minimal or parsing failed
            setLoaderMessage('Text extraction failed. Analyzing PDF as image...');
            const imagePart = await fileToGenerativePart(selectedFile);
            result = await convertDocumentToData({ image: imagePart }, outputFormat);
        } else {
             setLoaderMessage('Analyzing data with Gemini AI...');
             result = await convertDocumentToData({ text: pdfText }, outputFormat);
        }

      } else if (selectedFile.type.startsWith('image/')) {
        const imagePart = await fileToGenerativePart(selectedFile);
        setLoaderMessage('Analyzing data with Gemini AI...');
        result = await convertDocumentToData({ image: imagePart }, outputFormat);
      } else {
        throw new Error("Unsupported file type.");
      }
      setConversionResult(result);
    } catch (err: any) {
      setError(err.message || "An unknown error occurred during conversion.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = () => {
    if (!conversionResult || !selectedFile) return;

    const fileNameWithoutExt = selectedFile.name.substring(0, selectedFile.name.lastIndexOf('.')) || selectedFile.name;

    if (outputFormat === 'csv') {
        const blob = new Blob([conversionResult], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `${fileNameWithoutExt}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    } else if (outputFormat === 'excel') {
        try {
            const data = JSON.parse(conversionResult);
            const worksheet = XLSX.utils.json_to_sheet(data);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
            XLSX.writeFile(workbook, `${fileNameWithoutExt}.xlsx`);
        } catch(e) {
            console.error("Error creating Excel file:", e);
            setError("Failed to create Excel file. The AI model may have returned an invalid format.");
        }
    }
  };

  return (
    <main className="bg-gray-900 text-white min-h-screen flex flex-col items-center justify-center p-4 font-sans">
      <div className="w-full max-w-2xl mx-auto">
        <header className="text-center mb-8">
          <div className="flex items-center justify-center gap-4">
              <ExcelFileIcon className="w-12 h-12 text-brand-primary" />
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight bg-gradient-to-r from-brand-light to-brand-primary text-transparent bg-clip-text">
                  AI Document Converter
              </h1>
          </div>
          <p className="text-slate-400 mt-3 text-lg">
            Instantly convert PDF or Image documents into structured CSV or Excel files.
          </p>
        </header>

        <div className="relative bg-slate-800/50 backdrop-blur-lg border border-slate-700 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
          {isLoading && <Loader message={loaderMessage} />}
          <div className="flex flex-col items-center space-y-4">
            {!selectedFile ? (
              <FileUploadArea onFileSelect={handleFileSelect} onError={(msg) => { clearState(); setError(msg);}} />
            ) : (
                <>
                    <FileInfo file={selectedFile} onClear={clearState} />
                    <OutputFormatSelector format={outputFormat} setFormat={setOutputFormat} />
                </>
            )}
            {error && <ErrorDisplay message={error}/>}
          </div>
          
          <div className="pt-4">
            {conversionResult ? (
                <button
                onClick={handleDownload}
                className="w-full flex items-center justify-center gap-2 bg-brand-primary text-white font-bold py-3 px-6 rounded-lg shadow-lg hover:bg-brand-secondary transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-brand-light focus:ring-offset-2 focus:ring-offset-slate-800"
              >
                <DownloadIcon className="w-6 h-6" />
                Download {outputFormat.toUpperCase()}
              </button>
            ) : (
              <button
                onClick={handleConvert}
                disabled={!selectedFile || isLoading}
                className="w-full bg-slate-600 text-white font-bold py-3 px-6 rounded-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed enabled:hover:bg-slate-500 enabled:shadow-md"
              >
                Convert to {outputFormat.toUpperCase()}
              </button>
            )}
          </div>
        </div>
        <footer className="text-center mt-8 text-slate-500 text-sm">
            <p>Powered by Gemini AI</p>
        </footer>
      </div>
    </main>
  );
}