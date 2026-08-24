/**
 * @file RichTextEditor.tsx
 * @description 基于 Tiptap 的富文本编辑器主组件，集成 MUI 样式风格。
 * @modification
 * - [修复]: 彻底修复长内容在编辑模式下无法滚动到底部的问题。
 *   - 移除了 `.ProseMirror` 上的强制 `height: 100%`，改为 `min-height: 100%`，允许内容自然撑开。
 *   - 优化了 `rich-text-editor-content` 的布局，确保其作为 Flex 子元素能正确响应父容器高度变化。
 *   - 保持了工具栏切换时的平滑过渡效果（text shifting effect）。
 */

'use client';

import React, { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Link from '@tiptap/extension-link';
import { TextStyle } from '@tiptap/extension-text-style';
import { FontSize } from './extensions/FontSize';
import { Box, type SxProps, type Theme } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import EditorToolbar from './EditorToolbar';

/**
 * 编辑器组件属性接口
 */
interface RichTextEditorProps {
  /** 编辑器内容 (HTML 字符串) */
  content: string;
  /** 内容变更回调函数 */
  onChange: (content: string) => void;
  /** 占位提示文字 */
  placeholder?: string;
  /** 编辑区域最小高度 */
  minHeight?: string | number;
  /** 是否只读模式 */
  readOnly?: boolean;
  /** 是否隐藏工具栏 */
  hideToolbar?: boolean;
  /** 额外的 MUI 样式覆盖 */
  sx?: SxProps<Theme>;
}

/**
 * 富文本编辑器组件
 * 
 * 集成了 Tiptap 核心功能与 MUI 视觉风格。支持工具栏操作、占位符显示以及只读/编辑模式切换。
 */
const RichTextEditor: React.FC<RichTextEditorProps> = ({
  content,
  onChange,
  placeholder = '请输入内容...',
  minHeight = '150px', // 减小默认最小高度，增强响应式适配
  readOnly = false,
  hideToolbar = false,
  sx
}) => {
  const theme = useTheme();

  // 初始化 Tiptap 编辑器实例
  const editor = useEditor({
    extensions: [
      StarterKit,
      TextStyle,
      FontSize,
      Placeholder.configure({
        placeholder,
      }),
      Link.configure({
        openOnClick: false,
        protocols: ['http', 'https', 'mailto'],
      }),
    ],
    content, // 设置初始内容
    editable: !readOnly, // 设置初始编辑状态
    onUpdate: ({ editor }) => {
      // 内容更新时触发回调
      onChange(editor.getHTML());
    },
    immediatelyRender: false,
  });

  /**
   * [核心修复]: 监听外部 content 属性变化
   * 当外部传入的 content 改变且与编辑器当前内容不一致时（如“取消编辑”场景），强制同步编辑器内容。
   */
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content);
    }
  }, [content, editor]);

  /**
   * 监听只读模式变化，动态更新编辑器可编辑状态
   */
  useEffect(() => {
    if (editor) {
      editor.setEditable(!readOnly);
    }
  }, [editor, readOnly]);

  return (
    <Box
      sx={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        borderRadius: 1,
        bgcolor: 'transparent',
        overflow: 'hidden', // 确保子元素（如工具栏）不会溢出圆角
        ...sx
      }}
    >
      {/* 工具栏区域 - 保留平滑切换效果 */}
      <Box
        sx={{
          flexShrink: 0,
          maxHeight: hideToolbar ? 0 : '100px',
          opacity: hideToolbar ? 0 : 1,
          overflow: 'hidden',
          transition: 'max-height 0.3s ease, opacity 0.3s ease',
          zIndex: 1,
          borderBottom: hideToolbar ? 'none' : `1px solid ${alpha(theme.palette.divider, 0.1)}`,
        }}
      >
        <EditorToolbar editor={editor} />
      </Box>

      {/* 编辑内容区域 */}
      <Box
        className="rich-text-editor-content"
        sx={{
          px: '14px',
          py: 1.5,
          flexGrow: 1,
          minHeight: 0, // 关键：允许 Flex 子元素缩小到 0
          overflowY: 'auto', // 允许垂直滚动
          cursor: readOnly ? 'default' : 'text',
          transition: 'all 0.3s ease',
          zIndex: 1,
          display: 'flex',
          flexDirection: 'column',
          /* 优化滚动条样式 */
          '&::-webkit-scrollbar': {
            width: '6px',
          },
          '&::-webkit-scrollbar-thumb': {
            backgroundColor: alpha(theme.palette.text.disabled, 0.2),
            borderRadius: '10px',
          },
          '&::-webkit-scrollbar-thumb:hover': {
            backgroundColor: alpha(theme.palette.text.disabled, 0.4),
          },
          /* 确保 EditorContent 及其内部 div 能够正确伸展 */
          '& .tiptap-editor-wrapper': {
            flexGrow: 1,
            display: 'flex',
            flexDirection: 'column',
            minHeight: '100%',
          },
          /* Tiptap 核心编辑区域样式 (ProseMirror) */
          '& .ProseMirror': {
            outline: 'none',
            flexGrow: 1,
            minHeight: minHeight, // 使用传入的 minHeight 作为内容的最小高度
            lineHeight: '1.6',
            fontSize: '0.9rem',
            /* 占位符样式 */
            '& p.is-editor-empty:first-of-type::before': {
              content: 'attr(data-placeholder)',
              float: 'left',
              color: theme.palette.text.disabled,
              pointerEvents: 'none',
              height: 0,
              display: readOnly ? 'none' : 'block',
            },
            /* 列表样式 */
            '& ul, & ol': {
              paddingLeft: '1.5rem',
              margin: '0.5rem 0',
            },
            /* 引用块样式 */
            '& blockquote': {
              borderLeft: `3px solid ${theme.palette.divider}`,
              paddingLeft: '1rem',
              margin: '0.5rem 0',
              color: theme.palette.text.secondary,
            },
            /* 行内代码样式 */
            '& code': {
              backgroundColor: alpha(theme.palette.action.selected, 0.1),
              padding: '0.2rem 0.4rem',
              borderRadius: '4px',
              fontSize: '0.9em',
            },
            /* 代码块样式 */
            '& pre': {
              backgroundColor: alpha(theme.palette.common.black, 0.05),
              color: theme.palette.text.primary,
              padding: '0.75rem 1rem',
              borderRadius: '0.5rem',
              overflowX: 'auto',
              '& code': {
                backgroundColor: 'transparent',
                padding: 0,
              },
            },
            /* 段落间距优化 */
            '& p': {
              margin: 0,
              marginBottom: '0.35em',
            },
            '& p:last-child': {
              marginBottom: 0,
            }
          }
        }}
        onClick={() => !readOnly && editor?.chain().focus().run()}
      >
        <EditorContent
          editor={editor}
          className="tiptap-editor-wrapper"
        />
      </Box>
    </Box>
  );
};

export default RichTextEditor;
