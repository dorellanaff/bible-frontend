
"use client"

import * as React from "react"
import {
  Computer,
  Info,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Smartphone,
  Sun,
  TextCursorInput,
} from "lucide-react"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"

interface SettingsMenuProps {
  textSize: number;
  onTextSizeChange: (size: number) => void;
  onDataRefresh: () => void;
  onInfo: () => void;
  mobileFeedMode: boolean;
  onMobileFeedModeChange: (enabled: boolean) => void;
}

export function SettingsMenu({ textSize, onTextSizeChange, onDataRefresh, onInfo, mobileFeedMode, onMobileFeedModeChange }: SettingsMenuProps) {
  const { theme, setTheme } = useTheme()

  const handleSliderChange = (values: number[]) => {
    onTextSizeChange(values[0])
  }
  
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full">
          <Settings className="h-6 w-6" />
          <span className="sr-only">Ajustes</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-[calc(100vw-1.5rem)] max-w-[19.5rem] p-1.5"
        align="end"
        sideOffset={8}
      >
        <DropdownMenuLabel className="px-2 pb-1.5 pt-0.5 text-base font-headline">
          Ajustes
        </DropdownMenuLabel>

        <div className="rounded-xl border bg-muted/20 p-2.5">
          <div className="flex items-center gap-2">
            <TextCursorInput className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">Tamaño del texto</span>
            <span className="ml-auto rounded-md bg-background px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
              {Math.round(textSize * 100)}%
            </span>
          </div>
          <div
            className="mt-2 rounded-lg border bg-background px-3 py-1.5 text-center leading-relaxed"
            style={{ fontSize: `${Math.max(0.875, textSize)}rem` }}
          >
            La palabra es lámpara
          </div>
          <div className="mt-2 flex items-center gap-2.5">
            <Minus className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Slider
              min={0.8}
              max={1.5}
              step={0.1}
              value={[textSize]}
              onValueChange={handleSliderChange}
              aria-label="Tamaño del texto"
            />
            <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
          </div>
        </div>

        <div className="my-1.5 rounded-xl border bg-muted/20 p-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <Smartphone className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">Modo feed</div>
              <div className="text-xs text-muted-foreground">Un versículo por pantalla</div>
            </div>
            <Switch
              checked={mobileFeedMode}
              onCheckedChange={onMobileFeedModeChange}
              aria-label="Activar lectura estilo feed"
            />
          </div>
        </div>

        <div className="rounded-xl border bg-muted/20 p-2.5">
          <span className="mb-1.5 block text-sm font-semibold">Tema</span>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
            {[
              { value: "light", label: "Claro", icon: Sun },
              { value: "dark", label: "Oscuro", icon: Moon },
              { value: "system", label: "Sistema", icon: Computer },
            ].map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => setTheme(value)}
                className={
                  "flex h-9 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors " +
                  (theme === value
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground")
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <DropdownMenuSeparator className="my-1.5" />
        <DropdownMenuItem
          onClick={onDataRefresh}
          className="h-9 rounded-lg px-3"
        >
          <RefreshCw className="mr-3 h-4 w-4 text-muted-foreground" />
          <span>Actualizar datos</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={onInfo}
          className="h-9 rounded-lg px-3"
        >
          <Info className="mr-3 h-4 w-4 text-muted-foreground" />
          <span>Información</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
