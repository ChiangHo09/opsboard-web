/**
 * @file EditorToolbar.tsx
 * @description 富文本编辑器工具栏组件，提供加粗、斜体、列表、撤销重做等功能按钮。
 * @modification
 * - [Style]: 调整左右内边距为 1.5 (12px)，优化与下方文本的对齐节奏。
 * - [Fix]: 修复 useMemo 的条件调用问题（rules-of-hooks）和 currentPixel 的 prefer-const 错误，确保通过生产环境构建。
 */

import React, { useMemo } from 'react';
import { Editor } from '@tiptap/react';
import {
  Box,
  ToggleButton,
  ToggleButtonGroup,
  Divider,
  Tooltip,
  Select,
  MenuItem,
  IconButton,
  type SelectChangeEvent,
} from '@mui/material';
import {
  FormatBold,
  FormatItalic,
  FormatStrikethrough,
  Code,
  FormatListBulleted,
  FormatListNumbered,
  FormatQuote,
  Undo,
  Redo,
  Add as AddIcon,
  Remove as RemoveIcon,
} from '@mui/icons-material';

interface EditorToolbarProps {
  editor: Editor | null;
}

const FONT_SIZES = [
  { label: '特小', value: '12px' },
  { label: '较小', value: '14px' },
  { label: '默认', value: '16px' },
  { label: '较大', value: '18px' },
  { label: '很大', value: '24px' },
  { label: '极大', value: '32px' },
];

const EditorToolbar: React.FC<EditorToolbarProps> = ({ editor }) => {
  const currentFontSize = useMemo(() => {
    if (!editor) return '16px';
    return editor.getAttributes('textStyle').fontSize || '16px';
  }, [editor]);

  if (!editor) {
    return null;
  }

  const handleFontSizeChange = (event: SelectChangeEvent<string>) => {
    const size = event.target.value;
    if (size) {
      if (size === '16px') {
        // 对于默认字号，直接清除样式
        editor.chain().focus().unsetFontSize().run();
      } else {
        editor.chain().focus().setFontSize(size).run();
      }
    }
  };

  const handleAdjustFontSize = (delta: number) => {
    const currentPixel = parseInt(currentFontSize.replace('px', '')) || 16;
    let nextPixel = currentPixel + delta;

    // 限制范围在 10 到 72 之间
    if (nextPixel < 10) nextPixel = 10;
    if (nextPixel > 72) nextPixel = 72;

    const sizeStr = `${nextPixel}px`;
    if (nextPixel === 16) {
      editor.chain().focus().unsetFontSize().run();
    } else {
      editor.chain().focus().setFontSize(sizeStr).run();
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 0.5,
        py: 1,
        px: 1.5,
        bgcolor: 'transparent',
      }}
    >
      {/* 字号控制区 */}
      <Box sx={{ display: 'flex', alignItems: 'center', bgcolor: 'background.paper', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <Tooltip title="缩小字号" arrow>
          <IconButton size="small" onClick={() => handleAdjustFontSize(-2)} sx={{ borderRadius: 0, p: 0.5 }}>
            <RemoveIcon fontSize="small" />
          </IconButton>
        </Tooltip>

        <Select
          size="small"
          value={currentFontSize}
          onChange={handleFontSizeChange}
          sx={{
            minWidth: 80,
            height: 30,
            '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
            '& .MuiSelect-select': { py: 0, px: 1, display: 'flex', alignItems: 'center', fontSize: '0.875rem' }
          }}
          MenuProps={{
            PaperProps: { sx: { maxHeight: 300 } }
          }}
        >
          {FONT_SIZES.map((size) => (
            <MenuItem key={size.value} value={size.value} sx={{ fontSize: '0.875rem' }}>
              {size.label} ({size.value})
            </MenuItem>
          ))}
          {/* 当当前字号不在预设列表中时，显示一个隐藏的或额外的选项以支撑值映射 */}
          {!FONT_SIZES.some(s => s.value === currentFontSize) && (
            <MenuItem value={currentFontSize} sx={{ display: 'none' }}>
              自定义 ({currentFontSize})
            </MenuItem>
          )}
        </Select>

        <Tooltip title="增大字号" arrow>
            <IconButton size="small" aria-label="增大字号" onClick={() => handleAdjustFontSize(2)} sx={{ borderRadius: 0, p: 0.5 }}>
              <AddIcon fontSize="small" />
            </IconButton>
          </Tooltip>
      </Box>

      <Divider flexItem orientation="vertical" sx={{ mx: 0.5, my: 1 }} />

      <ToggleButtonGroup size="small" aria-label="text formatting">
        <Tooltip title="加粗" arrow>
          <ToggleButton
            value="bold"
            selected={editor.isActive('bold')}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <FormatBold fontSize="small" />
          </ToggleButton>
        </Tooltip>
        <Tooltip title="斜体" arrow>
          <ToggleButton
            value="italic"
            selected={editor.isActive('italic')}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <FormatItalic fontSize="small" />
          </ToggleButton>
        </Tooltip>
        <Tooltip title="删除线" arrow>
          <ToggleButton
            value="strike"
            selected={editor.isActive('strike')}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          >
            <FormatStrikethrough fontSize="small" />
          </ToggleButton>
        </Tooltip>
        <Tooltip title="代码块" arrow>
          <ToggleButton
            value="codeBlock"
            selected={editor.isActive('codeBlock')}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          >
            <Code fontSize="small" />
          </ToggleButton>
        </Tooltip>
      </ToggleButtonGroup>

      <Divider flexItem orientation="vertical" sx={{ mx: 0.5, my: 1 }} />

      <ToggleButtonGroup size="small" aria-label="lists">
        <Tooltip title="无序列表" arrow>
          <ToggleButton
            value="bulletList"
            selected={editor.isActive('bulletList')}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <FormatListBulleted fontSize="small" />
          </ToggleButton>
        </Tooltip>
        <Tooltip title="有序列表" arrow>
          <ToggleButton
            value="orderedList"
            selected={editor.isActive('orderedList')}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <FormatListNumbered fontSize="small" />
          </ToggleButton>
        </Tooltip>
        <Tooltip title="引用" arrow>
          <ToggleButton
            value="blockquote"
            selected={editor.isActive('blockquote')}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            <FormatQuote fontSize="small" />
          </ToggleButton>
        </Tooltip>
      </ToggleButtonGroup>

      <Divider flexItem orientation="vertical" sx={{ mx: 0.5, my: 1 }} />

      <ToggleButtonGroup size="small" aria-label="history">
        <Tooltip title="撤销" arrow>
          <span>
            <ToggleButton
              value="undo"
              onClick={() => editor.chain().focus().undo().run()}
              disabled={!editor.can().undo()}
            >
              <Undo fontSize="small" />
            </ToggleButton>
          </span>
        </Tooltip>
        <Tooltip title="重做" arrow>
          <span>
            <ToggleButton
              value="redo"
              onClick={() => editor.chain().focus().redo().run()}
              disabled={!editor.can().redo()}
            >
              <Redo fontSize="small" />
            </ToggleButton>
          </span>
        </Tooltip>
      </ToggleButtonGroup>
    </Box>
  );
};

export default EditorToolbar;
