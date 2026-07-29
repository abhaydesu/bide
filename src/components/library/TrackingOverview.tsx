import { Tooltip } from '../common/Tooltip';
import { useState, useEffect, useRef } from 'react';
import type { BookMetadata, BookStatus } from '../../lib/storage';
import { getReadingGoal, setReadingGoal, getManualFinishedCount, setManualFinishedCount, updateBookMetadataDetails, updateBookStatus } from '../../lib/storage';
import { ReadingCalendar } from './ReadingCalendar';
import { Pencil, BookOpen, ChevronLeft, ChevronRight, Clock, MoreVertical, Check, CheckCircle2 } from 'lucide-react';
import { GlossyButton } from '../common/GlossyButton';

interface TrackingOverviewProps {
  books: BookMetadata[];
  activity: Record<string, number>;
  onRefreshBooks?: () => void;
  onStatusChange?: (e: React.MouseEvent, id: string, status: BookStatus) => void;
}

function parseBookTitleAndAuthor(book: BookMetadata): { title: string; author?: string } {
  if (book.title) {
    return { title: book.title, author: book.author || undefined };
  }
  const clean = book.name.replace(/\.[^/.]+$/, "").replace(/_/g, " ").trim();
  const parts = clean.split(/\s*[-–—]\s*/);
  if (parts.length >= 2) {
    return {
      title: parts[0].trim(),
      author: parts.slice(1).join(" – ").trim()
    };
  }
  return { title: clean, author: book.author || undefined };
}

function formatLastRead(timestamp?: number): string {
  if (!timestamp) return '';
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / (1000 * 60));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function TrackingOverview({ books, activity, onRefreshBooks, onStatusChange }: TrackingOverviewProps) {
  const [goal, setGoal] = useState<number | null>(null);
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [inputFinishedValue, setInputFinishedValue] = useState('');
  const [pacingTab, setPacingTab] = useState<'yearly' | 'monthly' | 'weekly'>('yearly');
  const [manualFinished, setManualFinished] = useState<number>(0);
  const [carouselIndex, setCarouselIndex] = useState(0);

  // Cover Status Menu & Details Edit state
  const [coverMenuOpen, setCoverMenuOpen] = useState(false);
  const coverMenuRef = useRef<HTMLDivElement>(null);
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editAuthor, setEditAuthor] = useState('');
  
  const appFinishedCount = books.filter(b => b.status === 'finished').length;
  const finishedCount = appFinishedCount + manualFinished;

  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const diff = (now.getTime() - startOfYear.getTime()) + ((startOfYear.getTimezoneOffset() - now.getTimezoneOffset()) * 60 * 1000);
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  
  const expectedPacing = goal ? (dayOfYear / 365) * goal : 0;
  const isOnTrack = finishedCount >= expectedPacing;

  const remainingBooks = Math.max(0, goal ? goal - finishedCount : 0);
  const endOfYear = new Date(now.getFullYear(), 11, 31);
  const remainingDays = Math.max(1, Math.ceil((endOfYear.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  const remainingWeeks = remainingDays / 7;
  const remainingMonths = remainingDays / 30.4375;

  const monthlyPacing = remainingMonths > 0 ? remainingBooks / remainingMonths : 0;
  const weeklyPacing = remainingWeeks > 0 ? remainingBooks / remainingWeeks : 0;

  useEffect(() => {
    getReadingGoal().then(g => {
      setGoal(g);
      if (g) setInputValue(g.toString());
    });
    getManualFinishedCount().then(val => {
      setManualFinished(val);
    });
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!coverMenuRef.current?.contains(e.target as Node)) {
        setCoverMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleGoalSubmit = async () => {
    const newGoal = parseInt(inputValue, 10);
    if (!isNaN(newGoal) && newGoal > 0) {
      setGoal(newGoal);
      await setReadingGoal(newGoal);
    } else if (goal !== null) {
      setInputValue(goal.toString());
    }

    const newFinishedVal = parseInt(inputFinishedValue, 10);
    if (!isNaN(newFinishedVal) && newFinishedVal >= 0) {
      const calculatedManual = Math.max(0, newFinishedVal - appFinishedCount);
      setManualFinished(calculatedManual);
      await setManualFinishedCount(calculatedManual);
    }

    setIsEditingGoal(false);
  };

  const handleEditClick = () => {
    setIsEditingGoal(true);
    if (goal !== null) setInputValue(goal.toString());
    setInputFinishedValue(finishedCount.toString());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleGoalSubmit();
    if (e.key === 'Escape' && goal !== null) {
      setIsEditingGoal(false);
      setInputValue(goal.toString());
      setInputFinishedValue(finishedCount.toString());
    }
  };

  // Candidate books for Continue Reading Carousel: ONLY books set to 'reading' status, sorted by order of last read
  const continueReadingBooks = books
    .filter(b => b.status === 'reading')
    .sort((a, b) => {
      const timeA = a.lastRead || a.addedAt || 0;
      const timeB = b.lastRead || b.addedAt || 0;
      return timeB - timeA;
    });

  const activeBookIndex = Math.min(carouselIndex, Math.max(0, continueReadingBooks.length - 1));
  const activeBook = continueReadingBooks[activeBookIndex];

  const handlePrevBook = () => {
    if (continueReadingBooks.length === 0) return;
    setIsEditingDetails(false);
    setCarouselIndex(prev => (prev - 1 + continueReadingBooks.length) % continueReadingBooks.length);
  };

  const handleNextBook = () => {
    if (continueReadingBooks.length === 0) return;
    setIsEditingDetails(false);
    setCarouselIndex(prev => (prev + 1) % continueReadingBooks.length);
  };

  const handleStartEditDetails = (book: BookMetadata) => {
    const { title, author } = parseBookTitleAndAuthor(book);
    setEditTitle(title);
    setEditAuthor(author || '');
    setIsEditingDetails(true);
  };

  const handleSaveDetails = async () => {
    if (activeBook && editTitle.trim()) {
      await updateBookMetadataDetails(activeBook.id, editTitle, editAuthor);
      setIsEditingDetails(false);
      if (onRefreshBooks) onRefreshBooks();
    }
  };

  const handleStatusSelect = async (e: React.MouseEvent, status: BookStatus) => {
    e.preventDefault();
    e.stopPropagation();
    setCoverMenuOpen(false);
    if (activeBook) {
      if (onStatusChange) {
        onStatusChange(e, activeBook.id, status);
      } else {
        await updateBookStatus(activeBook.id, status);
        if (onRefreshBooks) onRefreshBooks();
      }
    }
  };

  return (
    <div className="flex flex-col gap-6 mb-12 animate-fade-in w-full">
      {/* Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full">
        
        {/* Left Column (Main Content) */}
        <div className="lg:col-span-8 flex flex-col gap-6 w-full">
          
          {/* Continue Reading Widget Carousel */}
          {activeBook && (
            <div className="w-full bg-ink-surface/80 backdrop-blur-xl border border-ink-border/50 rounded-3xl p-5 md:p-6 flex flex-col gap-4 shadow-sm relative overflow-hidden group">
              <div className="absolute -right-20 -top-20 w-64 h-64 bg-ink-accent/5 rounded-full blur-3xl pointer-events-none group-hover:bg-ink-accent/10 transition-colors duration-700" />
              
              {/* Carousel Header & Controls */}
              <div className="flex items-center justify-between w-full relative z-10">
                <div className="flex items-center gap-2">
                  <span className="text-ink-accent text-xs">✦</span>
                  <h2 className="text-sm md:text-base font-serif font-medium text-ink-text">Continue Reading</h2>
                </div>

                {continueReadingBooks.length > 1 && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-ink-text-muted px-2 py-0.5 rounded-full bg-ink-bg/60 border border-ink-border/40">
                      {activeBookIndex + 1} / {continueReadingBooks.length}
                    </span>
                    <div className="flex items-center gap-1">
                      <Tooltip text="Previous book">
                        <button
                          onClick={handlePrevBook}
                          className="btn-press bg-ink-bg/60 hover:bg-ink-bg border border-ink-border/50 text-ink-text p-1.5 rounded-full backdrop-blur-md transition-all hover:scale-105 active:scale-95"
                          aria-label="Previous book"
                        >
                          <ChevronLeft size={15} />
                        </button>
                      </Tooltip>
                      <Tooltip text="Next book">
                        <button
                          onClick={handleNextBook}
                          className="btn-press bg-ink-bg/60 hover:bg-ink-bg border border-ink-border/50 text-ink-text p-1.5 rounded-full backdrop-blur-md transition-all hover:scale-105 active:scale-95"
                          aria-label="Next book"
                        >
                          <ChevronRight size={15} />
                        </button>
                      </Tooltip>
                    </div>
                  </div>
                )}
              </div>

              {/* Active Book Details (Wireframe Layout) */}
              <div key={activeBook.id} className="flex flex-col md:flex-row gap-5 md:gap-6 items-stretch w-full relative z-10 animate-fade-in">
                {/* Book Cover with Triple Dot Status Menu */}
                <div className="w-28 md:w-36 shrink-0 shadow-md rounded-xl overflow-hidden relative border border-ink-border/30 group/cover">
                  {activeBook.coverImage ? (
                    <img src={activeBook.coverImage} alt={activeBook.name} className="w-full h-full object-cover aspect-[2/3]" />
                  ) : (
                    <div className="w-full h-full aspect-[2/3] bg-ink-text/5 flex items-center justify-center">
                      <BookOpen size={32} className="text-ink-text-muted/30" />
                    </div>
                  )}

                  {/* Triple Dot Status Menu Button */}
                  <div className="absolute top-2 right-2 z-30" ref={coverMenuRef}>
                    <Tooltip text="Change status">
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setCoverMenuOpen(!coverMenuOpen);
                        }}
                        className="btn-press p-1.5 rounded-full bg-black/60 text-white/90 hover:bg-black/80 backdrop-blur-md shadow-md transition-all opacity-80 hover:opacity-100"
                        aria-label="Change status menu"
                      >
                        <MoreVertical size={14} />
                      </button>
                    </Tooltip>

                    {coverMenuOpen && (
                      <div className="absolute top-full right-0 mt-1 w-36 bg-ink-surface border border-ink-border shadow-xl rounded-lg py-1 text-xs font-medium text-ink-text z-40 overflow-hidden">
                        {(['reading', 'want-to-read', 'finished', 'abandoned'] as const).map((st) => {
                          const labels: Record<BookStatus, string> = {
                            'reading': 'Currently Reading',
                            'want-to-read': 'Want to Read',
                            'finished': 'Finished',
                            'abandoned': 'DNF'
                          };
                          const isCurrent = (activeBook.status || 'reading') === st;

                          return (
                            <button
                              key={st}
                              onClick={(e) => handleStatusSelect(e, st)}
                              className="w-full text-left px-3 py-1.5 hover:bg-ink-bg flex items-center justify-between transition-colors"
                            >
                              <span>{labels[st]}</span>
                              {isCurrent && <CheckCircle2 size={12} className="text-ink-accent" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Content Column */}
                {(() => {
                  const { title, author } = parseBookTitleAndAuthor(activeBook);
                  const progressPct = Math.round(activeBook.progress || 0);
                  const totalPages = activeBook.totalPages || 100;
                  const pagesRead = activeBook.currentPage !== undefined 
                    ? activeBook.currentPage 
                    : Math.round((progressPct / 100) * totalPages);

                  return (
                    <div className="flex flex-col flex-1 justify-between w-full text-center md:text-left py-0.5 gap-3">
                      
                      {/* Title, Author & Last read / Editing Mode */}
                      {isEditingDetails ? (
                        <div className="flex flex-col gap-2 p-3 bg-ink-bg/60 border border-ink-border/50 rounded-xl backdrop-blur-md">
                          <div className="flex flex-col gap-1 text-left">
                            <label className="text-[10px] font-semibold uppercase tracking-wider text-ink-text-muted">Title</label>
                            <input
                              type="text"
                              value={editTitle}
                              onChange={e => setEditTitle(e.target.value)}
                              className="bg-ink-surface border border-ink-border/50 rounded-lg px-2.5 py-1 text-sm font-serif text-ink-text focus:outline-none focus:border-ink-accent"
                              placeholder="Book title"
                              autoFocus
                            />
                          </div>

                          <div className="flex flex-col gap-1 text-left">
                            <label className="text-[10px] font-semibold uppercase tracking-wider text-ink-text-muted">Author</label>
                            <input
                              type="text"
                              value={editAuthor}
                              onChange={e => setEditAuthor(e.target.value)}
                              className="bg-ink-surface border border-ink-border/50 rounded-lg px-2.5 py-1 text-xs text-ink-text focus:outline-none focus:border-ink-accent"
                              placeholder="Author name"
                            />
                          </div>

                          <div className="flex items-center gap-2 pt-1 justify-start">
                            <button
                              onClick={handleSaveDetails}
                              className="px-3 py-1 bg-ink-text text-ink-bg rounded-md text-xs font-semibold hover:opacity-90 flex items-center gap-1"
                            >
                              <Check size={12} /> Save
                            </button>
                            <button
                              onClick={() => setIsEditingDetails(false)}
                              className="px-2 py-1 text-ink-text-muted hover:text-ink-text text-xs font-medium"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-0.5 group/title relative">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-xl md:text-2xl font-serif font-semibold text-ink-text line-clamp-2 leading-tight">
                              {title}
                            </h3>
                            <Tooltip text="Edit title & author">
                              <button
                                onClick={() => handleStartEditDetails(activeBook)}
                                className="opacity-0 group-hover/title:opacity-100 btn-press p-1 rounded-md text-ink-text-muted hover:text-ink-accent hover:bg-ink-bg/60 transition-all shrink-0 mt-0.5"
                                aria-label="Edit title and author"
                              >
                                <Pencil size={13} />
                              </button>
                            </Tooltip>
                          </div>

                          <p className="text-xs md:text-sm font-medium text-ink-text-muted/90 line-clamp-1">
                            {author || <span className="italic opacity-60">No author specified</span>}
                          </p>

                          <div className="flex items-center justify-center md:justify-start gap-1 text-xs text-ink-text-muted mt-0.5">
                            <Clock size={12} className="text-ink-accent/80" />
                            <span>Last read : {activeBook.lastRead ? formatLastRead(activeBook.lastRead) : 'Recently added'}</span>
                          </div>
                        </div>
                      )}

                      {/* Progress & Resume Action */}
                      <div className="flex flex-col gap-2 mt-2">
                        <div className="flex items-baseline justify-center md:justify-start gap-1.5 text-xs">
                          <span className="text-xs font-semibold font-serif text-ink-text">{progressPct}%</span>
                          <span className="text-ink-text-muted font-medium">[{pagesRead}/{totalPages}]</span>
                        </div>

                        <div className="w-full bg-ink-bg/60 rounded-full h-2 overflow-hidden border border-ink-border/40">
                          <div 
                            className="bg-ink-accent h-full rounded-full transition-all duration-1000 ease-out relative"
                            style={{ width: `${Math.max(progressPct, 2)}%` }}
                          >
                            <div className="absolute top-0 right-0 bottom-0 left-0 bg-white/20 animate-pulse" />
                          </div>
                        </div>
                        
                        <div className="pt-1 flex justify-center md:justify-start">
                          <GlossyButton
                            to={`/read/${activeBook.id}`}
                            text="Resume reading"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Bottom Dot Indicators */}
              {continueReadingBooks.length > 1 && (
                <div className="flex items-center justify-center gap-1.5 pt-0.5 relative z-10">
                  {continueReadingBooks.map((b, idx) => (
                    <button
                      key={b.id}
                      onClick={() => {
                        setIsEditingDetails(false);
                        setCarouselIndex(idx);
                      }}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === activeBookIndex 
                          ? 'w-6 bg-ink-accent' 
                          : 'w-1.5 bg-ink-text-muted/20 hover:bg-ink-text-muted/40'
                      }`}
                      title={parseBookTitleAndAuthor(b).title}
                      aria-label={`Go to book ${idx + 1}`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
          
          {/* Reading Goal Card */}
          <div className="w-full bg-ink-surface/80 backdrop-blur-xl border border-ink-border/50 rounded-3xl p-5 md:p-6 shadow-sm flex flex-col relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-ink-accent/5 rounded-bl-full -z-10 group-hover:scale-110 transition-transform duration-700 ease-out" />
            
            <div className="flex items-center justify-between mb-3">
              <h3 className="editorial-title text-xl font-medium text-ink-text">Reading Goal</h3>
              {goal !== null && !isEditingGoal && (
                <Tooltip text="Edit Goal">
<button 
                  onClick={handleEditClick}
                  className="btn-press bg-ink-bg border border-ink-border/50 text-ink-accent p-2 rounded-full shadow-sm hover:bg-ink-surface/80 transition-colors"
                >
                  <Pencil size={14} />
                </button>
</Tooltip>
              )}
            </div>
            
            {goal !== null && !isEditingGoal && (
              <div className="flex bg-ink-bg/50 p-1 rounded-full border border-ink-border/50 backdrop-blur-md mb-4 w-full max-w-[280px] mx-auto md:mx-0">
                {(['yearly', 'monthly', 'weekly'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setPacingTab(tab)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-full transition-all duration-300 capitalize ${
                      pacingTab === tab ? 'bg-ink-surface text-ink-text shadow-sm border border-ink-border/50' : 'text-ink-text-muted hover:text-ink-text'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            )}
            
            <div className="flex flex-col items-center md:items-start justify-center flex-1 py-2">
              {(!goal || isEditingGoal) ? (
                <div className="flex flex-col items-center md:items-start w-full animate-fade-in gap-3">
                  <div className="flex items-center gap-3 w-full max-w-[200px] justify-between">
                    <span className="text-sm font-medium text-ink-text-muted">Target Goal:</span>
                    <input
                      type="number"
                      placeholder="e.g. 12"
                      value={inputValue}
                      onChange={e => setInputValue(e.target.value)}
                      onKeyDown={handleKeyDown}
                      autoFocus
                      className="bg-transparent border-b border-ink-accent/50 focus:border-ink-accent outline-none text-right font-serif text-xl text-ink-text w-16 transition-colors"
                    />
                  </div>
                  <div className="flex items-center gap-3 w-full max-w-[200px] justify-between">
                    <span className="text-sm font-medium text-ink-text-muted">Books Finished:</span>
                    <input
                      type="number"
                      placeholder="e.g. 5"
                      value={inputFinishedValue}
                      onChange={e => setInputFinishedValue(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="bg-transparent border-b border-ink-accent/50 focus:border-ink-accent outline-none text-right font-serif text-xl text-ink-text w-16 transition-colors"
                    />
                  </div>
                  <button 
                    onClick={handleGoalSubmit}
                    className="mt-2 px-4 py-2 bg-ink-text text-ink-bg rounded-full text-xs font-semibold hover:opacity-90 transition-opacity"
                  >
                    Save Changes
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center md:items-start animate-fade-in w-full">
                  <div className="flex items-baseline gap-2 mb-2">
                    <span className="text-5xl font-serif text-ink-accent tracking-tight">
                      {pacingTab === 'yearly' && finishedCount}
                      {pacingTab === 'monthly' && monthlyPacing.toFixed(1)}
                      {pacingTab === 'weekly' && weeklyPacing.toFixed(1)}
                    </span>
                    <span className="text-2xl text-ink-text-muted/60 font-sans">
                      {pacingTab === 'yearly' && `of ${goal}`}
                      {pacingTab === 'monthly' && `/ mo`}
                      {pacingTab === 'weekly' && `/ wk`}
                    </span>
                  </div>
                  
                  <span className="text-sm font-medium text-ink-text-muted mb-5">
                    {pacingTab === 'yearly' ? 'Books finished this year' : 'Required pacing'}
                  </span>
                  
                  <div className={`inline-flex px-4 py-1.5 rounded-full text-xs font-medium border ${
                    remainingBooks === 0 
                      ? 'bg-ink-accent/10 text-ink-accent border-ink-accent/20'
                      : isOnTrack 
                        ? 'bg-ink-accent/10 text-ink-accent border-ink-accent/20' 
                        : 'bg-ink-text-muted/10 text-ink-text-muted border-ink-border/50'
                  }`}>
                    {remainingBooks === 0 ? '🎉 Goal Completed!' : (isOnTrack ? '✨ You are on track!' : 'Slightly behind schedule')}
                  </div>
                </div>
              )}
            </div>
          </div>
          
        </div>

        {/* Right Column (Sidebar) */}
        <div className="lg:col-span-4 flex flex-col gap-6 w-full">
          {/* Streaks & Activity Card */}
          <div className="w-full bg-ink-surface/80 backdrop-blur-xl border border-ink-border/50 rounded-3xl p-6 shadow-sm flex flex-col h-full min-h-[380px]">
            <ReadingCalendar activity={activity} />
          </div>
        </div>
        
      </div>
    </div>
  );
}
