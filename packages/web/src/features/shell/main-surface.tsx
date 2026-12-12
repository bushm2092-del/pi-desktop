import type { ReactNode } from "react";
import { ConnectionNotice } from "../rpc/connection-notice";

const home1 =
  "[--thread-content-max-width:var(--thread-content-responsive-max-width,inherit)] [--thread-body-max-width:calc(var(--thread-content-max-width)+var(--thread-body-inline-padding,0px)*2)] mx-auto w-full max-w-(--thread-body-max-width) px-[var(--thread-body-inline-padding,var(--padding-toolbar))] w-full empty:hidden";

interface MainSurfaceProps {
  /** 输入框上方的内容：首页是欢迎语，会话页是消息流。 */
  body: ReactNode;
  /** 输入框上方的工具条。 */
  rail?: ReactNode;
  composer: ReactNode;
  /** 会话页由消息流自己滚动，外层不再滚动。 */
  fixedBody?: boolean;
}

/** 首页和会话页共用的主区域外壳；背景由 AppShell 的底板绘制，避免盖住底部圆角。 */
export function MainSurface({ body, rail, composer, fixedBody }: MainSurfaceProps) {
  return (
    <main
      className="[--thread-floating-content-top-inset:calc(var(--spacing)*2)] [--thread-floating-content-bottom-inset:calc(var(--spacing)*2)] relative isolate flex min-h-0 min-w-0 flex-1 flex-col outline-none border-l-hairline border-l-(--app-shell-sidebar-divider) [--app-shell-main-content-border-width:var(--border-width-hairline)] electron:overflow-hidden electron:forced-colors:outline electron:forced-colors:outline-solid electron:forced-colors:outline-[CanvasText] windows:overflow-visible windows:forced-colors:-outline-offset-1 mt-(--app-shell-titlebar-height) in-[[data-app-shell-trailing-sidebar-visible=true]]:rounded-ee-xl-base"
      data-app-shell-main-surface="default"
      tabIndex={-1}
      style={{ borderLeftColor: "transparent", "--app-shell-page-banner-height": "0px" }}
    >
      <ConnectionNotice />
      <div className="relative isolate flex min-h-0 flex-1 overflow-hidden rtl:flex-row-reverse">
        <div
          className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
          data-app-shell-main-content-layout="default"
          data-app-shell-right-panel-full-width="false"
          data-app-shell-workspace-layout="split"
        >
          <div
            className="relative mt-(--app-shell-main-content-frame-top-offset) flex min-h-0 min-w-full flex-1 flex-col @container/app-shell-main-content [--thread-docked-panel-header-overlap:calc((var(--thread-floating-content-top-inset)-var(--spacing)*2)*var(--thread-docked-header-overlap-factor,0))] [--thread-content-top-inset:calc(var(--spacing)*8)] [--app-shell-main-content-frame-top-offset:0px] [--app-shell-main-content-top-offset:calc(var(--app-shell-root-banner-height,0px)+var(--app-shell-application-menu-height)+var(--app-shell-titlebar-height)+var(--app-shell-main-content-frame-top-offset)+var(--app-shell-main-toolbar-height))] self-end"
            style={{ width: "100%" }}
          >
            <div className="relative flex min-h-0 flex-1 [--thread-content-responsive-max-width:var(--thread-content-expanded-max-width,inherit)] @max-thread-expanded/app-shell-main-content:[--thread-content-responsive-max-width:var(--thread-content-compact-max-width,inherit)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[var(--app-shell-content-fade-height,calc(var(--spacing)*4))] bg-[image:var(--app-shell-content-fade,linear-gradient(to_bottom,currentColor,transparent))] text-surface transition-opacity duration-basic opacity-(--app-shell-content-fade-opacity,0) hidden"
              ></div>
              <div
                className="flex h-full min-h-0 min-w-0 flex-1 flex-col outline-none"
                data-app-shell-focus-area="main"
              >
                <div className="contents">
                  <div className="contents">
                    <div className="contents">
                      <span hidden></span>
                      <div className="flex h-full flex-col">
                        <div className="relative h-full min-h-0 flex flex-col">
                          <div className="relative min-h-0 flex-1">
                            <div className="min-h-0 h-full">
                              <div className="@container/left-panel relative flex h-full min-h-0 flex-col">
                                <div
                                  className={`[container-type:size] relative flex min-h-0 w-full flex-1 flex-col has-[[data-work-onboarding-carousel]]:overflow-x-hidden [container-name:home-main-content] ${fixedBody ? "overflow-hidden" : "overflow-y-auto"} [&:has([data-feature='game-surface'])_[data-feature='game-source']]:invisible [scrollbar-gutter:stable_both-edges]`}
                                  role="main"
                                >
                                  <div
                                    className={`group/home-composer-layout relative flex min-h-0 w-full flex-1 flex-col ${fixedBody ? "[--thread-composer-overlap:--spacing(10)]" : "pt-6"}`}
                                  >
                                    <div className="contents">
                                      <div className="contents">
                                        <div
                                          className="group/home-takeover peer/above-takeover min-h-0 overflow-y-auto has-[[data-homepage-takeover]]:flex-1"
                                          data-placement="above-composer"
                                        >
                                          <div className={home1}></div>
                                        </div>
                                        <div className="contents peer-has-[[data-homepage-takeover]]/above-takeover:hidden">
                                          <div className="contents" aria-hidden="false">
                                            {body}
                                          </div>
                                        </div>
                                      </div>
                                      <div
                                        className={`flex min-w-0 shrink-0 flex-col group-has-[[data-homepage-takeover]]/home-composer-layout:flex-none min-h-fit justify-end ${fixedBody ? "pointer-events-none -mt-(--thread-composer-overlap) grow-0" : "grow basis-0"}`}
                                      >
                                        {!fixedBody && (
                                          <div className="[--thread-content-max-width:var(--thread-content-responsive-max-width,inherit)] [--thread-body-max-width:calc(var(--thread-content-max-width)+var(--thread-body-inline-padding,0px)*2)] mx-auto w-full max-w-(--thread-body-max-width) px-[var(--thread-body-inline-padding,var(--padding-toolbar))] min-w-0 flex-col gap-2 group-has-[[data-homepage-takeover]]/home-composer-layout:hidden flex -mt-16">
                                            <div
                                              data-home-ambient-suggestions="true"
                                              className="ms-[calc(var(--composer-suggestion-inline-inset)-var(--composer-inline-overhang))] me-[calc(var(--composer-suggestion-inline-inset)+var(--composer-inline-overhang))] h-fit min-h-0 min-w-0"
                                            ></div>
                                          </div>
                                        )}
                                        <div className="">
                                          <div data-composer-dock="" className="relative z-20 pt-1.5 pb-4">
                                            <div className="[--thread-content-max-width:var(--thread-content-responsive-max-width,inherit)] [--thread-body-max-width:calc(var(--thread-content-max-width)+var(--thread-body-inline-padding,0px)*2)] mx-auto w-full max-w-(--thread-body-max-width) px-[var(--thread-body-inline-padding,var(--padding-toolbar))] relative flex flex-col *:mb-2">
                                              <div className="ms-[calc(var(--composer-suggestion-inline-inset)-var(--composer-inline-overhang))] me-[calc(var(--composer-suggestion-inline-inset)+var(--composer-inline-overhang))] min-w-0"></div>
                                            </div>
                                            <div>
                                              <div className="[--thread-content-max-width:var(--thread-content-responsive-max-width,inherit)] [--thread-body-max-width:calc(var(--thread-content-max-width)+var(--thread-body-inline-padding,0px)*2)] mx-auto w-full max-w-(--thread-body-max-width) px-[var(--thread-body-inline-padding,var(--padding-toolbar))] relative flex flex-col gap-2">
                                                <div className="contents" data-home-feed-composer="true">
                                                  <div className="contents">
                                                    <div className="contents">
                                                      <div className="contents">
                                                        <div
                                                          className="contents"
                                                          data-dropdown-overlay-side="bottom"
                                                        >
                                                          <div
                                                            className="pointer-events-auto min-w-0 w-full"
                                                            data-composer-placement="home"
                                                          >
                                                            <div
                                                              data-above-composer-portal="true"
                                                              className="relative px-[var(--home-composer-inline-inset)] empty:hidden electron:grid"
                                                            ></div>
                                                            <div className="px-[var(--home-composer-inline-inset)] pb-2 empty:hidden"></div>
                                                            <div className="px-[var(--home-composer-inline-inset)] pb-2 empty:hidden has-[[data-home-beacon-banner]]:px-0"></div>
                                                            <div className="flex flex-col gap-2 after:content-['']">
                                                              <span hidden></span>
                                                            </div>
                                                            <div className="px-[var(--home-composer-inline-inset)] empty:hidden"></div>
                                                            <div className="pb-2 empty:hidden"></div>
                                                            {rail}
                                                            <div className="flex w-full flex-col gap-2 relative">
                                                              <div className="contents">
                                                                {composer}
                                                                <div
                                                                  className="absolute inset-x-0 top-full mx-auto mt-6 w-fit max-w-full"
                                                                  data-markdown-copy="exclude"
                                                                ></div>
                                                              </div>
                                                            </div>
                                                          </div>
                                                        </div>
                                                      </div>
                                                    </div>
                                                  </div>
                                                </div>
                                              </div>
                                            </div>
                                            <div className="[--thread-content-max-width:var(--thread-content-responsive-max-width,inherit)] [--thread-body-max-width:calc(var(--thread-content-max-width)+var(--thread-body-inline-padding,0px)*2)] mx-auto w-full max-w-(--thread-body-max-width) px-[var(--thread-body-inline-padding,var(--padding-toolbar))] relative flex flex-col *:mt-2">
                                              <div className="order-last min-w-0 empty:hidden"></div>
                                            </div>
                                          </div>
                                        </div>
                                        <div className="contents">
                                          <div className="contents">
                                            <div className={home1}></div>
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
