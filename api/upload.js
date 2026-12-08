import Busboy from 'busboy';
import { extractText } from 'unpdf';

export const config = {
  api: {
    bodyParser: false,
  },
};

const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4MB (Vercel Serverless 요청 제한 고려)

function decodeFilename(rawName) {
  if (!rawName) return 'document.txt';
  try {
    // multipart 헤더에서 latin1로 디코딩된 UTF-8 파일명 복구
    const utf8 = Buffer.from(rawName, 'latin1').toString('utf8');
    return utf8.includes('\uFFFD') ? rawName : utf8;
  } catch {
    return rawName;
  }
}

function parseMultipartFile(req) {
  return new Promise((resolve, reject) => {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('multipart/form-data')) {
      return reject(new Error('multipart/form-data 형식으로 파일을 전송해주세요.'));
    }

    const busboy = Busboy({
      headers: req.headers,
      limits: {
        fileSize: MAX_FILE_SIZE_BYTES,
        files: 1,
      },
    });

    let fileData = null;
    let fileSizeExceeded = false;

    busboy.on('file', (_fieldname, fileStream, info) => {
      const { filename, mimeType } = info;
      const chunks = [];

      fileStream.on('data', (chunk) => {
        chunks.push(chunk);
      });

      fileStream.on('limit', () => {
        fileSizeExceeded = true;
      });

      fileStream.on('end', () => {
        fileData = {
          fileName: decodeFilename(filename),
          mimeType: mimeType || 'application/octet-stream',
          buffer: Buffer.concat(chunks),
        };
      });
    });

    busboy.on('error', (err) => reject(err));

    busboy.on('finish', () => {
      if (fileSizeExceeded) {
        return reject(new Error('파일 크기는 최대 4MB까지 업로드할 수 있습니다.'));
      }
      if (!fileData || fileData.buffer.length === 0) {
        return reject(new Error('업로드된 파일이 비어 있거나 찾을 수 없습니다.'));
      }
      resolve(fileData);
    });

    req.pipe(busboy);
  });
}

function normalizeExtractedText(rawText) {
  return rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\0')
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: '허용되지 않은 HTTP 메서드입니다.' });
  }

  try {
    const startTime = Date.now();
    const { fileName, mimeType, buffer } = await parseMultipartFile(req);
    const lowerName = fileName.toLowerCase();

    const isPdf = mimeType === 'application/pdf' || lowerName.endsWith('.pdf');
    const isText =
      mimeType.startsWith('text/') ||
      lowerName.endsWith('.txt') ||
      lowerName.endsWith('.md');

    if (!isPdf && !isText) {
      return res.status(400).json({
        error: '지원하지 않는 파일 형식입니다. TXT, PDF (또는 MD) 파일을 업로드해주세요.',
      });
    }

    let extractedText = '';
    let pageCount = 1;

    if (isPdf) {
      const pdfResult = await extractText(new Uint8Array(buffer), { mergePages: true });
      pageCount = pdfResult.totalPages || 1;
      extractedText = normalizeExtractedText(
        Array.isArray(pdfResult.text) ? pdfResult.text.join('\n\n') : pdfResult.text || ''
      );

      if (!extractedText) {
        return res.status(422).json({
          error:
            'PDF에서 텍스트를 추출하지 못했습니다. 스캔된 이미지 PDF가 아닌 텍스트 기반 PDF인지 확인해주세요.',
        });
      }
    } else {
      extractedText = normalizeExtractedText(buffer.toString('utf-8'));
      if (!extractedText) {
        return res.status(422).json({
          error: '문서에 추출할 텍스트가 없습니다.',
        });
      }
    }

    const wordCount = extractedText.split(/\s+/).filter(Boolean).length;
    const estimatedTokens = Math.ceil(extractedText.length / 3.5);
    const durationMs = Date.now() - startTime;

    return res.status(200).json({
      fileName,
      fileType: isPdf ? 'pdf' : lowerName.endsWith('.md') ? 'md' : 'txt',
      fileSize: buffer.length,
      pageCount,
      charCount: extractedText.length,
      wordCount,
      estimatedTokens,
      text: extractedText,
      durationMs,
    });
  } catch (error) {
    console.error('[api/upload] 파일 처리 오류:', error);
    const message = error?.message || '파일 처리 중 서버 오류가 발생했습니다.';
    const status = message.includes('4MB') || message.includes('multipart') ? 400 : 500;
    return res.status(status).json({ error: message });
  }
}
