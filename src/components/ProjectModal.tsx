import React from 'react';
import { X, ExternalLink, Github, CheckCircle, Cpu } from 'lucide-react';
import { Project, ThemeMode } from '../types';

interface ProjectModalProps {
  project: Project | null;
  onClose: () => void;
  onOpenContact: () => void;
  themeMode?: ThemeMode;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  project,
  onClose,
  onOpenContact,
  themeMode = 'light'
}) => {
  if (!project) return null;
  const isDark = themeMode === 'dark';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className={`border rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl font-sans ${
        isDark
          ? 'bg-[#10121a] border-[#262b40] text-slate-200'
          : 'bg-white border-slate-200 text-slate-800'
      }`}>
        {/* Header Bar */}
        <div className={`flex items-center justify-between px-6 py-4 border-b sticky top-0 z-10 ${
          isDark
            ? 'border-[#1f2438] bg-[#10121a]/95'
            : 'border-slate-200 bg-white/95'
        }`}>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500"></div>
            <span className={`text-xs font-mono uppercase tracking-wider font-semibold ${
              isDark ? 'text-amber-400' : 'text-amber-700'
            }`}>
              {project.category} Project
            </span>
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDark
                ? 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          <div>
            <h2 className={`text-2xl font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{project.title}</h2>
            <p className={`text-sm font-mono mt-1 ${isDark ? 'text-cyan-400' : 'text-cyan-700'}`}>{project.tagline}</p>
          </div>

          {/* Metrics Banner */}
          {project.metrics && (
            <div className={`p-3.5 border rounded-xl flex items-center gap-3 text-xs ${
              isDark
                ? 'bg-blue-950/40 border-blue-800/40 text-blue-300'
                : 'bg-blue-50 border-blue-200 text-blue-900'
            }`}>
              <Cpu className={`w-4 h-4 shrink-0 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
              <span><strong>Performance Metric:</strong> {project.metrics}</span>
            </div>
          )}

          {/* Description */}
          <div className="space-y-2">
            <h3 className={`text-xs font-mono uppercase font-bold tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Architecture & Summary</h3>
            <p className={`text-sm leading-relaxed p-4 rounded-xl border ${
              isDark
                ? 'text-slate-300 bg-[#0b0c10] border-[#1b1f2e]'
                : 'text-slate-700 bg-slate-50 border-slate-200'
            }`}>
              {project.description}
            </p>
          </div>

          {/* Key Engineering Highlights */}
          <div className="space-y-2.5">
            <h3 className={`text-xs font-mono uppercase font-bold tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Key Highlights</h3>
            <div className="space-y-2">
              {project.highlights.map((hl, i) => (
                <div key={i} className={`flex items-start gap-2 text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  <CheckCircle className={`w-4 h-4 shrink-0 mt-0.5 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                  <span>{hl}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Tech Stack Badges */}
          <div className="space-y-2">
            <h3 className={`text-xs font-mono uppercase font-bold tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Technologies Used</h3>
            <div className="flex flex-wrap gap-2">
              {project.tags.map((t) => (
                <span
                  key={t}
                  className={`text-xs px-2.5 py-1 rounded font-mono border ${
                    isDark
                      ? 'bg-[#181b2a] text-cyan-300 border-[#272e48]'
                      : 'bg-slate-100 text-cyan-800 border-slate-200'
                  }`}
                >
                  {t}
                </span>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className={`flex flex-wrap items-center justify-between gap-3 pt-4 border-t ${
            isDark ? 'border-[#1f2438]' : 'border-slate-200'
          }`}>
            <div className="flex items-center gap-2">
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noreferrer"
                className={`px-4 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors border ${
                  isDark
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                }`}
              >
                <Github className="w-4 h-4" />
                <span>GitHub Repo</span>
              </a>

              <a
                href={project.liveUrl}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg flex items-center gap-2 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Live Demo</span>
              </a>
            </div>

            <button
              onClick={() => {
                onClose();
                onOpenContact();
              }}
              className={`text-xs font-semibold underline cursor-pointer ${
                isDark ? 'text-amber-400 hover:text-amber-300' : 'text-amber-700 hover:text-amber-800'
              }`}
            >
              Discuss a similar project →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
