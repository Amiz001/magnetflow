import React from 'react';
import {
  Archive,
  Disc,
  File,
  FileAudio,
  FileCode,
  FileImage,
  FileText,
  FileVideo,
  Folder,
} from 'lucide-react';
import { getFileExtension } from '@shared/format';

interface FileTypeIconProps {
  name: string;
  fileCount?: number;
  size?: number;
  className?: string;
}

const VIDEO_EXT = new Set(['mp4', 'mkv', 'avi', 'mov', 'webm', 'm4v', 'wmv', 'flv']);
const AUDIO_EXT = new Set(['mp3', 'flac', 'wav', 'ogg', 'aac', 'm4a', 'opus']);
const ARCHIVE_EXT = new Set(['zip', 'tar', 'gz', 'tgz', 'bz2', 'xz', '7z', 'rar', 'zst']);
const DISC_EXT = new Set(['iso', 'img', 'dmg', 'vhd', 'qcow2']);
const IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp', 'tiff']);
const DOC_EXT = new Set(['pdf', 'txt', 'md', 'epub', 'doc', 'docx', 'csv']);
const CODE_EXT = new Set(['json', 'xml', 'yaml', 'yml', 'sh', 'py', 'ts', 'js', 'exe', 'msi', 'deb', 'rpm']);

export const FileTypeIcon: React.FC<FileTypeIconProps> = ({
  name,
  fileCount = 1,
  size = 18,
  className = 'text-ink-secondary shrink-0',
}) => {
  if (fileCount > 1) {
    return <Folder size={size} className={className} strokeWidth={1.75} />;
  }

  const ext = getFileExtension(name);
  if (DISC_EXT.has(ext)) return <Disc size={size} className={className} strokeWidth={1.75} />;
  if (VIDEO_EXT.has(ext)) return <FileVideo size={size} className={className} strokeWidth={1.75} />;
  if (AUDIO_EXT.has(ext)) return <FileAudio size={size} className={className} strokeWidth={1.75} />;
  if (ARCHIVE_EXT.has(ext)) return <Archive size={size} className={className} strokeWidth={1.75} />;
  if (IMAGE_EXT.has(ext)) return <FileImage size={size} className={className} strokeWidth={1.75} />;
  if (DOC_EXT.has(ext)) return <FileText size={size} className={className} strokeWidth={1.75} />;
  if (CODE_EXT.has(ext)) return <FileCode size={size} className={className} strokeWidth={1.75} />;
  return <File size={size} className={className} strokeWidth={1.75} />;
};
