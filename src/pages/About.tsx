import React, { useState, useEffect } from 'react';
import { ref, onValue } from '../config/firebase';
import { database } from '../config/firebase';
import { SiteSettings, TeamMember } from '../types';
import {
  Users,
  Target,
  Award,
  Heart,
  ArrowUpRight,
  GraduationCap,
  Languages,
} from 'lucide-react';
import { Link } from 'react-router-dom';

function BrandMark() {
  return (
    <div className="flex items-center gap-1.5" aria-hidden>
      <span className="w-7 h-1.5 rounded-full bg-sky-500 dark:bg-sky-400" />
      <span className="w-3 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
    </div>
  );
}

function SectionHeading({
  title,
  subtitle,
  align = 'center',
}: {
  title: React.ReactNode;
  subtitle?: string;
  align?: 'center' | 'left';
}) {
  const isCenter = align === 'center';

  return (
    <div className={isCenter ? 'text-center mb-12' : 'mb-7'}>
      <div className={`mb-4 ${isCenter ? 'flex justify-center' : ''}`}>
        <BrandMark />
      </div>

      <h2 className="text-2xl sm:text-3xl font-light tracking-tight text-neutral-950 dark:text-white">
        {title}
      </h2>

      {subtitle && (
        <p
          className={`text-sm sm:text-base text-neutral-500 dark:text-neutral-400 mt-3 leading-relaxed ${
            isCenter ? 'max-w-xl mx-auto' : ''
          }`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}

type Tone = 'sky' | 'gold';

const TONE_CLASSES: Record<
  Tone,
  {
    bg: string;
    text: string;
    hover: string;
  }
> = {
  sky: {
    bg: 'bg-sky-50 dark:bg-sky-400/10',
    text: 'text-sky-600 dark:text-sky-400',
    hover: 'group-hover:bg-sky-100 dark:group-hover:bg-sky-400/15',
  },
  gold: {
    bg: 'bg-amber-50 dark:bg-amber-400/10',
    text: 'text-amber-600 dark:text-amber-400',
    hover: 'group-hover:bg-amber-100 dark:group-hover:bg-amber-400/15',
  },
};

function IconTile({
  icon: Icon,
  tone,
  size = 'normal',
}: {
  icon: React.ComponentType<{ className?: string }>;
  tone: Tone;
  size?: 'normal' | 'large';
}) {
  const c = TONE_CLASSES[tone];

  return (
    <div
      className={`
        ${size === 'large' ? 'w-14 h-14 rounded-2xl' : 'w-11 h-11 rounded-xl'}
        ${c.bg} ${c.hover}
        flex items-center justify-center shrink-0
        transition-all duration-300
      `}
    >
      <Icon
        className={`${size === 'large' ? 'w-6 h-6' : 'w-5 h-5'} ${c.text}`}
      />
    </div>
  );
}

function Surface({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`
        rounded-3xl
        border border-neutral-200/80 dark:border-neutral-800
        bg-white dark:bg-neutral-900/70
        shadow-sm
        transition-all duration-300
        ${className}
      `}
    >
      {children}
    </div>
  );
}

const About: React.FC = () => {
  const [settings, setSettings] = useState<SiteSettings[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  useEffect(() => {
    const settingsRef = ref(database, 'siteSettings');

    const unsubscribeSettings = onValue(settingsRef, (snapshot) => {
      if (snapshot.exists()) {
        const settingsData = snapshot.val();

        const settingsList: SiteSettings[] = Object.keys(settingsData).map(
          (key) => ({
            id: key,
            ...settingsData[key],
          })
        );

        setSettings(settingsList);
      }
    });

    const teamRef = ref(database, 'teamMembers');

    const unsubscribeTeam = onValue(teamRef, (snapshot) => {
      if (snapshot.exists()) {
        const teamData = snapshot.val();

        const teamList: TeamMember[] = Object.keys(teamData)
          .map((key) => ({
            id: key,
            ...teamData[key],
          }))
          .filter((member) => member.isActive)
          .sort((a, b) => a.order - b.order);

        setTeamMembers(teamList);
      }
    });

    return () => {
      unsubscribeSettings();
      unsubscribeTeam();
    };
  }, []);

  const getSetting = (key: string) => {
    const setting = settings.find((s) => s.key === key);
    return setting?.value || '';
  };

  const storeName = getSetting('store_name');
  const storeDescription = getSetting('site_description');

  const values = [
    {
      icon: Target,
      title: 'Excellence',
      description:
        'We strive for excellence in every product we offer and every service we provide.',
      tone: 'sky' as Tone,
    },
    {
      icon: Heart,
      title: 'Integrity',
      description:
        'Honesty and transparency are at the core of all our business relationships.',
      tone: 'gold' as Tone,
    },
    {
      icon: Users,
      title: 'Community',
      description:
        'We believe in building strong relationships and giving back to our community.',
      tone: 'sky' as Tone,
    },
  ];

  const highlights = [
    { icon: Award, text: 'Quality guarantee', tone: 'gold' as Tone },
    { icon: Heart, text: 'Customer-first approach', tone: 'sky' as Tone },
    { icon: Target, text: 'Competitive pricing', tone: 'gold' as Tone },
    { icon: Users, text: 'Expert support team', tone: 'sky' as Tone },
  ];

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 transition-colors duration-300">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[400px] rounded-full bg-sky-400/5 dark:bg-sky-400/5 blur-3xl" />
        <div className="pointer-events-none absolute top-20 right-0 w-[300px] h-[300px] rounded-full bg-amber-400/5 dark:bg-amber-400/5 blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <header className="text-center max-w-3xl mx-auto mb-20 md:mb-28">
            <div className="flex justify-center mb-6">
              <BrandMark />
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-light tracking-tight text-neutral-950 dark:text-white">
              About{' '}
              <span className="font-normal bg-gradient-to-r from-sky-500 to-sky-600 dark:from-sky-400 dark:to-sky-300 bg-clip-text text-transparent">
                {storeName}
              </span>
            </h1>

            <p className="mt-6 text-base sm:text-lg text-neutral-600 dark:text-neutral-400 leading-8">
              {storeDescription}
            </p>

            <div className="mt-8 flex items-center justify-center gap-2 text-xs uppercase tracking-[0.2em] text-neutral-400 dark:text-neutral-500">
              <span>Quality</span>
              <span className="w-1 h-1 rounded-full bg-amber-500" />
              <span>Trust</span>
              <span className="w-1 h-1 rounded-full bg-sky-500" />
              <span>Service</span>
            </div>
          </header>

          <section className="grid lg:grid-cols-[1.15fr_0.85fr] gap-8 lg:gap-12 mb-24 md:mb-32">
            <div className="lg:pr-8">
              <SectionHeading title="Our Story" align="left" />

              <div className="space-y-5 text-neutral-600 dark:text-neutral-400 leading-7">
                <p>
                  Founded with a vision to make quality products accessible to
                  everyone, our shop has been serving customers with dedication
                  and excellence for years.
                </p>

                <p>
                  We believe in building lasting relationships with our
                  customers by providing not just products, but complete
                  solutions that meet their needs.
                </p>

                <p>
                  Our commitment to quality, innovation, and customer
                  satisfaction drives everything we do.
                </p>
              </div>
            </div>

            <Surface className="p-7 sm:p-8">
              <div className="flex items-start justify-between mb-7">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-amber-600 dark:text-amber-400 mb-2">
                    Our promise
                  </p>
                  <h3 className="text-xl font-medium text-neutral-950 dark:text-white">
                    Why choose us
                  </h3>
                </div>

                <div className="w-9 h-9 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center">
                  <ArrowUpRight className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
                </div>
              </div>

              <ul className="space-y-3">
                {highlights.map((item, index) => (
                  <li
                    key={index}
                    className="flex items-center gap-4 p-3 rounded-2xl hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors group"
                  >
                    <IconTile icon={item.icon} tone={item.tone} />
                    <span className="text-sm text-neutral-700 dark:text-neutral-300">
                      {item.text}
                    </span>
                  </li>
                ))}
              </ul>
            </Surface>
          </section>

          <section className="mb-24 md:mb-32">
            <SectionHeading
              title="Our Values"
              subtitle="The principles that guide how we work, serve, and grow."
            />

            <div className="grid md:grid-cols-3 gap-5">
              {values.map((value, index) => (
                <Surface
                  key={index}
                  className="group p-7 sm:p-8 hover:-translate-y-1 hover:shadow-md"
                >
                  <IconTile
                    icon={value.icon}
                    tone={value.tone}
                    size="large"
                  />

                  <div className="mt-7">
                    <h3 className="text-lg font-medium text-neutral-950 dark:text-white">
                      {value.title}
                    </h3>

                    <div
                      className={`mt-3 w-8 h-px ${
                        value.tone === 'gold'
                          ? 'bg-amber-400'
                          : 'bg-sky-400'
                      }`}
                    />

                    <p className="mt-4 text-sm text-neutral-600 dark:text-neutral-400 leading-6">
                      {value.description}
                    </p>
                  </div>
                </Surface>
              ))}
            </div>
          </section>

          <section className="mb-24 md:mb-32">
            <SectionHeading
              title="Meet Our Team"
              subtitle="Leadership, specialists, and craftspeople behind Decor Drapes Instyle."
            />

            {teamMembers.length > 0 ? (() => {
              const resolveTier = (member: TeamMember, idx: number): 1 | 2 | 3 => {
                if (member.level === 1 || member.level === 2 || member.level === 3) {
                  return member.level;
                }
                if (member.tier === 'leadership') return 1;
                if (member.tier === 'lead') return 2;
                if (member.tier === 'specialist') return 3;

                const pos = (member.position || '').toLowerCase();
                if (/(founder|owner|ceo|director|managing|partner|proprietor)/.test(pos)) return 1;
                if (/(head|lead|manager|supervisor|coordinator|architect)/.test(pos)) return 2;
                if (idx === 0) return 1;
                return 3;
              };

              const tier1: TeamMember[] = [];
              const tier2: TeamMember[] = [];
              const tier3: TeamMember[] = [];

              teamMembers.forEach((m, idx) => {
                const t = resolveTier(m, idx);
                if (t === 1) tier1.push(m);
                else if (t === 2) tier2.push(m);
                else tier3.push(m);
              });

              const formatLanguages = (
                langs?: string | string[] | Record<string, string>
              ): string => {
                if (!langs) return '';
                if (Array.isArray(langs)) return langs.filter(Boolean).join(', ');
                if (typeof langs === 'object') {
                  return Object.values(langs).filter(Boolean).join(', ');
                }
                return langs.trim();
              };

              const renderMemberCard = (member: TeamMember, size: 'lg' | 'md' | 'sm') => {
                const spokenLanguages = formatLanguages(
                  member.languages as string | string[] | Record<string, string> | undefined
                );

                return (
                <Surface
                  key={member.id}
                  className={`group text-center hover:-translate-y-1 hover:shadow-md ${
                    size === 'lg'
                      ? 'p-8 sm:p-9 w-full max-w-md border-sky-200/80 dark:border-sky-500/30'
                      : size === 'md'
                      ? 'p-7 w-full sm:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)] max-w-sm'
                      : 'p-6 sm:p-7'
                  }`}
                >
                  <div
                    className={`relative mx-auto ${
                      size === 'lg' ? 'w-28 h-28' : size === 'md' ? 'w-24 h-24' : 'w-20 h-20'
                    }`}
                  >
                    <div className="absolute inset-0 rounded-full bg-gradient-to-br from-sky-400 to-amber-400 opacity-0 group-hover:opacity-100 blur-md transition-opacity duration-500" />
                    <div
                      className={`relative overflow-hidden rounded-full ring-4 ring-white dark:ring-neutral-900 ${
                        size === 'lg' ? 'w-28 h-28' : size === 'md' ? 'w-24 h-24' : 'w-20 h-20'
                      }`}
                    >
                      <img
                        src={
                          member.image ||
                          'https://images.pexels.com/photos/220453/pexels-photo-220453.jpeg'
                        }
                        alt={member.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  <div className="mt-5">
                    {(member.department || member.experience) && (
                      <div className="mb-2 flex flex-wrap justify-center gap-1.5">
                        {member.department && (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-sky-50 dark:bg-sky-400/10 text-sky-700 dark:text-sky-300">
                            {member.department}
                          </span>
                        )}
                        {member.experience && (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 dark:bg-amber-400/10 text-amber-700 dark:text-amber-300">
                            {member.experience}
                          </span>
                        )}
                      </div>
                    )}

                    <h3
                      className={`${
                        size === 'lg' ? 'text-xl' : 'text-lg'
                      } font-medium text-neutral-950 dark:text-white`}
                    >
                      {member.name}
                    </h3>

                    <p className="mt-1 text-sm font-medium text-sky-600 dark:text-sky-400">
                      {member.position}
                    </p>

                    {member.location && (
                      <p className="mt-1 text-xs text-neutral-400 dark:text-neutral-500">
                        {member.location}
                      </p>
                    )}

                    {(member.education || spokenLanguages) && (
                      <div className="mt-3 flex flex-col items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                        {member.education && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800/80 text-neutral-700 dark:text-neutral-200">
                            <GraduationCap className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                            <span>{member.education}</span>
                          </span>
                        )}
                        {spokenLanguages && (
                          <span className="inline-flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400">
                            <Languages className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>{spokenLanguages}</span>
                          </span>
                        )}
                      </div>
                    )}

                    {member.bio && (
                      <p className="mt-3 text-sm text-neutral-500 dark:text-neutral-400 leading-6 max-w-xs mx-auto">
                        {member.bio}
                      </p>
                    )}

                    {member.reportsTo && (
                      <p className="mt-3 text-[11px] font-mono text-neutral-400 dark:text-neutral-500">
                        Reports to: {member.reportsTo}
                      </p>
                    )}
                  </div>
                </Surface>
                );
              };

              return (
                <div className="space-y-2">
                  {/* Tier 1: Leadership */}
                  {tier1.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-6">
                      {tier1.map((m) => renderMemberCard(m, 'lg'))}
                    </div>
                  )}

                  {/* Org Connector Stem */}
                  {tier1.length > 0 && (tier2.length > 0 || tier3.length > 0) && (
                    <div className="py-1" aria-hidden>
                      <div className="w-px h-8 bg-neutral-300 dark:bg-neutral-700 mx-auto" />
                      <div className="max-w-3xl mx-auto h-px bg-neutral-200 dark:bg-neutral-800" />
                    </div>
                  )}

                  {/* Tier 2: Department Leads */}
                  {tier2.length > 0 && (
                    <div className="pt-2">
                      <p className="text-center text-[11px] font-mono uppercase tracking-[0.18em] text-neutral-400 dark:text-neutral-500 mb-5">
                        Department Leads &amp; Consultation
                      </p>
                      <div className="flex flex-wrap justify-center gap-5">
                        {tier2.map((m) => renderMemberCard(m, 'md'))}
                      </div>
                    </div>
                  )}

                  {/* Org Connector Stem to Tier 3 */}
                  {tier2.length > 0 && tier3.length > 0 && (
                    <div className="py-2" aria-hidden>
                      <div className="w-px h-8 bg-neutral-300 dark:bg-neutral-700 mx-auto" />
                      <div className="max-w-4xl mx-auto h-px bg-neutral-200 dark:bg-neutral-800" />
                    </div>
                  )}

                  {/* Tier 3: Specialists & Installation Team */}
                  {tier3.length > 0 && (
                    <div className="pt-2">
                      <p className="text-center text-[11px] font-mono uppercase tracking-[0.18em] text-neutral-400 dark:text-neutral-500 mb-5">
                        Design, Tailoring &amp; Installation Specialists
                      </p>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {tier3.map((m) => renderMemberCard(m, 'sm'))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })() : (
              <Surface className="text-center p-10 border-dashed">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-sky-50 dark:bg-sky-400/10 flex items-center justify-center">
                  <Users className="w-7 h-7 text-sky-500 dark:text-sky-400" />
                </div>

                <p className="mt-5 text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl mx-auto leading-6">
                  Our dedicated team of professionals is here to help you find
                  exactly what you need. With years of experience and a passion
                  for customer service, we're committed to your satisfaction.
                </p>
              </Surface>
            )}
          </section>

          <section>
            <Surface className="p-8 sm:p-10 lg:p-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div className="max-w-xl">
                <p className="text-xs uppercase tracking-[0.18em] text-sky-600 dark:text-sky-400 mb-2">
                  Showroom &amp; Home Visits
                </p>
                <h2 className="text-2xl sm:text-3xl font-light text-neutral-950 dark:text-white">
                  Ready to explore swatches in person?
                </h2>
                <p className="mt-3 text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Visit our Mission Road showroom in Bengaluru (Bangalore Curtains), or reach out for directions, timings, and free doorstep measurement.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Link
                  to="/contact#map"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-medium transition-colors shadow-sm"
                >
                  <span>View Map &amp; Contact</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-sm font-medium transition-colors"
                >
                  <span>Browse Products</span>
                </Link>
              </div>
            </Surface>
          </section>

          <div className="mt-20 pt-8 border-t border-neutral-200 dark:border-neutral-800 flex justify-center">
            <BrandMark />
          </div>
        </div>
      </div>
    </div>
  );
};

export default About;
