import { BotIcon } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type SubmitEvent } from 'react';
import { Button } from '~/components/ui/button';
import { ScrollArea } from '~/components/ui/scroll-area';
import { Textarea } from '~/components/ui/textarea';
import { api, type ChatMessage, type ChatExchange } from '~/lib/api';
import { createTextPlayback } from '~/lib/textPlayback';
import { streamChat } from '~/lib/chatStream';
import type { MetaFunction } from 'react-router';

export const meta: MetaFunction = () => {
  return [
    { title: 'SpendRadar - Assets' },
    { name: 'description', content: 'FinAI 자산 분석 & 금융 어시스턴트 page of FinAI' },
  ];
};

function Assets() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState('');
  const [partial, setPartial] = useState('');
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api<{ messages: ChatMessage[] }>('/chat/messages', { signal: controller.signal })
      .then((data) => {
        setMessages(data.messages);
        setLoading(false);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setError(error.message);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);
  const [draft, setDraft] = useState('');
  const threadRef = useRef<HTMLDivElement>(null);
  const canSend = draft.trim().length > 0 && draft.length <= 2000 && !sending && !loading;

  function scrollThreadToEnd() {
    requestAnimationFrame(() => {
      const viewport = threadRef.current?.querySelector('[data-slot="scroll-area-viewport"]');

      if (viewport instanceof HTMLElement) {
        viewport.scrollTop = viewport.scrollHeight;
      }
    });
  }

  useEffect(() => {
    scrollThreadToEnd();
  }, [messages, partial, progress]);
  async function sendMessage() {
    const content = draft.trim();

    if (!canSend) {
      return;
    }

    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setSending(true);
    setPartial('');
    setProgress('질문을 보내고 있어요.');
    setError('');
    const optimisticId = -Date.now();
    setMessages((current) => [
      ...current,
      { id: optimisticId, role: 'user', content, createdAt: new Date().toISOString() },
    ]);
    setDraft('');
    let savedUser = false;
    let completed: ChatExchange | undefined;
    const playback = createTextPlayback(setPartial, controller.signal);
    try {
      await streamChat(content, controller.signal, (event) => {
        if (event.event === 'user') {
          savedUser = true;
          setMessages((current) => current.map((m) => (m.id === optimisticId ? event.data : m)));
        } else if (event.event === 'status') setProgress(event.data.text);
        else if (event.event === 'delta') {
          setProgress('');
          playback.append(event.data.text);
        } else if (event.event === 'done') {
          completed = event.data;
          setProgress('');
        }
      });
      if (completed) {
        const exchange = completed as ChatExchange;
        await playback.finish(exchange.assistantMessage.content);
        setMessages((current) => [
          ...current.filter((m) => m.id !== optimisticId && m.id !== exchange.userMessage.id),
          exchange.userMessage,
          exchange.assistantMessage,
        ]);
        setPartial('');
      }
    } catch (error) {
      playback.dispose();
      if (controller.signal.aborted) return;
      setError(error instanceof Error ? error.message : '메시지 전송에 실패했어요.');
      // Discard incomplete text; it is never stored as a completed assistant answer.
      setPartial('');
      if (!savedUser) setDraft(content);
      try {
        const history = await api<{ messages: ChatMessage[] }>('/chat/messages');
        if (!controller.signal.aborted) setMessages(history.messages);
      } catch {
        /* Keep the visible question when history is unavailable. */
      }
    } finally {
      playback.dispose();
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted) {
        setSending(false);
        setProgress('');
      }
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    sendMessage();
  }

  function handleDraftKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className='mx-auto flex w-full max-w-240 flex-col gap-10 px-4 pt-24'>
      <div className='flex flex-col gap-2'>
        <h1 className='md:text-4xl text-2xl font-bold'>FinAI 자산 분석 & 금융 어시스턴트</h1>
        <p className='text-xs sm:text-sm md:text-base text-secondary-foreground'>
          가계부 내역과 AI 지출 예측을 바탕으로 FinAI와 자유롭게 대화하고, 맞춤형 소비 분석과 지출
          관리 조언을 받아보세요.
        </p>
      </div>
      <div className='flex h-[calc(100dvh-18rem)] min-h-120 w-full flex-col overflow-hidden rounded-2xl bg-white shadow-md'>
        <div className='flex w-full flex-row gap-4 border-b p-6'>
          <BotIcon className='size-12 rounded-full bg-secondary p-2 text-primary' />
          <div>
            <p className='text-xl font-bold'>FinAI 에이전트</p>
            <p className='text-base text-gray-500'>
              가계부 내역과 AI 지출 예측 기반 맞춤형 소비 상담
            </p>
          </div>
        </div>
        <ScrollArea ref={threadRef} className='min-h-0 flex-1'>
          <div className='flex flex-col gap-4 px-6 py-5'>
            {loading ? <p role='status'>대화를 불러오는 중입니다.</p> : null}
            {messages.map((message) =>
              message.role === 'assistant' ? (
                <div key={message.id} className='flex items-start gap-3'>
                  <div className='flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary'>
                    <BotIcon className='size-5 text-primary' />
                  </div>
                  <p className='whitespace-pre-wrap break-words max-w-[75%] rounded-2xl bg-[#eff4ff] px-4 py-3 text-sm leading-6'>
                    {message.content}
                  </p>
                </div>
              ) : (
                <div key={message.id} className='flex justify-end'>
                  <p className='whitespace-pre-wrap break-words max-w-[75%] rounded-2xl bg-primary px-4 py-3 text-sm leading-6 text-primary-foreground'>
                    {message.content}
                  </p>
                </div>
              ),
            )}
            {sending && (
              <div className='flex items-start gap-3' aria-busy='true'>
                <div className='flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary'>
                  <BotIcon className='size-5 text-primary' />
                </div>
                <div className='max-w-[75%] rounded-2xl bg-[#eff4ff] px-4 py-3 text-sm leading-6'>
                  {partial ? (
                    <p className='whitespace-pre-wrap break-words'>
                      {partial}
                      <span
                        className='ml-1 inline-block h-4 w-1 animate-pulse bg-primary'
                        aria-hidden='true'
                      />
                    </p>
                  ) : (
                    <p role='status' className='animate-pulse text-secondary-foreground'>
                      {progress || '답변을 준비하고 있어요.'}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
        {error ? (
          <p role='alert' className='px-6 py-2 text-destructive'>
            {error}
          </p>
        ) : null}
        <form className='flex items-end gap-2 border-t px-6 py-4' onSubmit={handleSubmit}>
          <Textarea
            maxLength={2000}
            disabled={sending || loading}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleDraftKeyDown}
            placeholder='메시지를 입력하세요'
            rows={1}
            className='max-h-32 min-h-12 flex-1 resize-none overflow-y-auto bg-[#eff4ff]'
          />
          <Button type='submit' disabled={!canSend} className='h-12 rounded-xl px-4'>
            {sending ? '답변 생성 중' : '전송'}
          </Button>
        </form>
      </div>
    </div>
  );
}

export default Assets;
