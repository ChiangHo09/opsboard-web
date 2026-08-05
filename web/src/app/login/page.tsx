/**
 * @file page.tsx
 * @description 此文件定义了应用的登录页面。
 * @modification
 * - 替换 any 类型为具体的 ChallengeData 接口以通过 ESLint 检查。
 */
'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
    Box, Card, CardContent, TextField, Button,
    Typography, CircularProgress, Alert, GlobalStyles
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import LoginIcon from '@mui/icons-material/Login';
import { useAuth } from '@/hooks/useAuth';
import { getChallenge, type ChallengeResponse } from '@/api/auth';
import { sha256Hex } from '@/api/crypto';
import DetailLoading from '@/components/ui/DetailLoading';
import logoSrc from '@/assets/logo.svg';
import loginBg from '@/assets/login_background.jpg';

interface ChallengeData {
    ps: string;
    pd: number;
    hn?: string;
    hv?: string;
}

const LoginContent = (): React.JSX.Element => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    // 蜜罐字段：正常用户不会填写，始终为空
    const [honeypot, setHoneypot] = useState('');
    // Challenge 状态：页面加载时自动获取
    const [challenge, setChallenge] = useState<ChallengeResponse | null>(null);
    const [challengeData, setChallengeData] = useState<ChallengeData | null>(null);
    
    // 是否正在计算安全工作量证明
    const [isMining, setIsMining] = useState(false);
    
    // 行为追踪
    const clientEnv = useRef({
        mouseMoves: 0,
        keysPressed: 0,
        mountTime: 0,
    });

    // 追踪浏览器自动填充状态，用于正确驱动 MUI 的 shrink 和 notch
    const [usernameAutofill, setUsernameAutofill] = useState(false);
    const [passwordAutofill, setPasswordAutofill] = useState(false);
    const cardRef = useRef<HTMLDivElement>(null);
    const theme = useTheme();

    /**
     * 创建自动填充事件处理器。
     * 通过 CSS animation 事件检测浏览器 autofill 状态，
     * 并通过 setState 通知 MUI 更新 Label shrink 与 notch 缺口。
     */
    const makeAutofillHandler = (setter: (v: boolean) => void) =>
        (e: React.AnimationEvent<HTMLInputElement>) => {
            if (e.animationName === 'mui-auto-fill') setter(true);
            if (e.animationName === 'mui-auto-fill-cancel') setter(false);
        };

    const { login, isLoading, error } = useAuth();

    useEffect(() => {
        cardRef.current?.focus();
        
        // 初始化行为特征
        clientEnv.current.mountTime = Date.now();
        const onMouseMove = () => clientEnv.current.mouseMoves++;
        const onKeyDown = () => clientEnv.current.keysPressed++;
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('keydown', onKeyDown);

        // 页面加载时自动获取 Challenge（服务端签发的高级防护指令集）
        getChallenge()
            .then((res) => {
                setChallenge(res);
                try {
                    // 解码 Base64 Payload
                    const decoded = atob(res.payload);
                    setChallengeData(JSON.parse(decoded));
                } catch (e) {
                    console.error('[Challenge] Payload parse error', e);
                }
            })
            .catch((err) => console.warn('[Challenge] 获取失败，将跳过时间戳验证:', err));

        return () => {
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        let nonce = 0;
        let envBase64 = '';

        if (challengeData && challenge) {
            setIsMining(true);
            try {
                // 1. 收集环境指纹
                const env = {
                    ...clientEnv.current,
                    submitTime: Date.now(),
                    wd: navigator.webdriver || false,
                    w: window.screen.width,
                    h: window.screen.height,
                };
                envBase64 = btoa(JSON.stringify(env));

                // 2. PoW 工作量挖矿 (考虑到 UI 线程可能阻塞，如果 difficulty 很大这里需要用 Worker，当前 difficulty 3 耗时极小)
                const { ps, pd } = challengeData;
                const prefix = '0'.repeat(pd);
                
                // 给 UI 线程一个渲染"计算中"状态的机会
                await new Promise(resolve => setTimeout(resolve, 0));

                while (true) {
                    const hash = sha256Hex(`${ps}${nonce}`);
                    if (hash.startsWith(prefix)) break;
                    nonce++;
                    // 防止死循环 (如后端配置错误)
                    if (nonce > 500000) break; 
                }
            } catch (err) {
                console.error('[PoW] 计算失败', err);
            } finally {
                setIsMining(false);
            }
        }

        try {
            await login({
                username,
                password,
                // 动态蜜罐：使用服务端下发的特征名
                ...(challengeData?.hn ? { [challengeData.hn]: honeypot || challengeData?.hv } : {}),
                // Challenge 字段
                ...(challenge ? {
                    ct: challenge.token,
                    cp: challenge.payload,
                    cn: nonce,
                    ce: envBase64
                } : {}),
            });
        } catch (_err) {
            // Error handled by AuthProvider
        }
    };


    const tfSX = {
        // 聚焦时边框颜色
        '& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.palette.primary.main,
        },
        // 聚焦时 Label 颜色
        '& .MuiInputLabel-root.Mui-focused': {
            color: theme.palette.primary.main,
        },
    } as const;

    return (
        <>
            {/*
              * 登录页全局样式：
              * 1. autofill 动画事件（onAnimationStart 检测帧），用于 React state 驱动 shrink
              * 2. 跨浏览器 autofill 样式覆盖（Chromium/Safari 用 :-webkit-autofill，Firefox/完整规范用 :autofill）
              *    必须用 !important 才能覆盖浏览器自身的 UA 样式
              */}
            <GlobalStyles styles={`
                /* autofill 事件检测 keyframes，配合 React onAnimationStart 驱动 shrink 状态 */
                @keyframes mui-auto-fill { from { opacity: 1; } }
                @keyframes mui-auto-fill-cancel { from { opacity: 1; } }
                input:-webkit-autofill {
                    animation-name: mui-auto-fill !important;
                    animation-duration: 1ms !important;
                }
                input:not(:-webkit-autofill) {
                    animation-name: mui-auto-fill-cancel !important;
                    animation-duration: 1ms !important;
                }
            `} />
            <Box
                sx={{
                    height: '100vh',
                    position: 'relative',
                    display: 'flex',
                    flexDirection: { xs: 'column', md: 'row' },
                    alignItems: 'center',
                    justifyContent: { xs: 'space-evenly', md: 'center' },
                    p: { xs: 2, md: 0 },
                    overflow: 'hidden',
                }}
            >
                <Box
                    sx={{
                        position: 'absolute',
                        top: -10,
                        left: -10,
                        right: -10,
                        bottom: -10,
                        zIndex: 0,
                    }}
                >
                    <Box
                        component="img"
                        src={loginBg.src}
                        alt="background"
                        sx={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            filter: 'blur(6px)',
                        }}
                    />
                </Box>

                <Box
                    sx={{
                        flex: { xs: 'none', md: '0 0 60%' },
                        width: { xs: '100%', md: '60%' },
                        height: { xs: 'auto', md: '100%' },
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1,
                        position: 'relative'
                    }}
                >
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
                        <Box
                            component="img"
                            src={logoSrc.src}
                            alt="logo"
                            sx={{
                                height: { xs: '6rem', sm: '7.5rem', md: 180 },
                                width: 'auto',
                                filter: 'brightness(0) invert(1)'
                            }}
                        />
                        <Typography
                            variant="h4"
                            sx={{
                                fontSize: { xs: '1.8rem', sm: '2.2rem', md: '2.5rem' },
                                fontWeight: 500,
                                color: '#ffffff'
                            }}
                        >
                            运维信息表
                        </Typography>
                    </Box>
                </Box>

                <Box sx={{ flex: { xs: 'none', md: '0 0 40%' }, width: { xs: '100%', md: '40%' }, height: { xs: 'auto', md: '100%' }, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, position: 'relative' }}>
                    <Card ref={cardRef} tabIndex={-1} elevation={0} sx={{ width: '100%', maxWidth: 360, outline: 'none', backgroundColor: '#ffffff' }}>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>用户登录</Typography>
                            <Box component="form" onSubmit={handleSubmit} noValidate>
                                {error && (
                                    <Alert severity="error" sx={{ width: '100%', mb: 2 }}>
                                        {error}
                                    </Alert>
                                )}
                                <TextField
                                    fullWidth margin="normal" label="用户名"
                                    value={username} onChange={e => setUsername(e.target.value)} sx={tfSX}
                                    disabled={isLoading}
                                    // shrink 由 React state 驱动，确保 notch 正确展开
                                    InputLabelProps={{ shrink: usernameAutofill || username !== '' }}
                                    inputProps={{ onAnimationStart: makeAutofillHandler(setUsernameAutofill) }}
                                />
                                <TextField
                                    fullWidth margin="normal" label="密码" type="password"
                                    value={password} onChange={e => setPassword(e.target.value)} sx={tfSX}
                                    disabled={isLoading}
                                    // shrink 由 React state 驱动，确保 notch 正确展开
                                    InputLabelProps={{ shrink: passwordAutofill || password !== '' }}
                                    inputProps={{ onAnimationStart: makeAutofillHandler(setPasswordAutofill) }}
                                />
                                {/* 动态蜜罐字段：对用户不可见，自动化脚本会自动填充或覆写，如果正常用户没碰，其值始终等于 challengeData.hv */}
                                {challengeData?.hn && (
                                    <div aria-hidden="true" style={{ opacity: 0, position: 'absolute', top: '-9999px', left: '-9999px', height: 0, overflow: 'hidden' }}>
                                        <label htmlFor={challengeData.hn}>请勿填写此字段</label>
                                        <input
                                            type="text"
                                            id={challengeData.hn}
                                            name={challengeData.hn}
                                            tabIndex={-1}
                                            autoComplete="off"
                                            // 初始化为服务端期望的陷阱特征值
                                            value={honeypot || challengeData.hv || ''}
                                            onChange={(e) => setHoneypot(e.target.value)}
                                        />
                                    </div>
                                )}
                                <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
                                    <Button
                                        fullWidth
                                        variant="contained"
                                        color="primary"
                                        startIcon={(isLoading || isMining) ? null : <LoginIcon />}
                                        type="submit"
                                        disabled={isLoading || isMining}
                                        sx={{ height: 40 }}
                                    >
                                        {isMining ? <><CircularProgress size={20} color="inherit" sx={{ mr: 1 }} /> 安全计算中...</> :
                                            isLoading ? <CircularProgress size={24} color="inherit" /> : '登录'}
                                    </Button>
                                </Box>
                            </Box>
                        </CardContent>
                    </Card>
                </Box>
            </Box>
        </>
    );
};

// 默认导出 LoginPage 组件
const LoginPage = (): React.JSX.Element => {
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    if (!isMounted) {
        return <DetailLoading />;
    }

    return <LoginContent />;
};

export default LoginPage;
