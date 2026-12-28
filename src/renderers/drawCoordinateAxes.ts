import type { CoordinateAxes } from "../document/CoordinateAxes";
import { TEXT_FONT_FAMILY } from "../document/TextObject";

/** Eksenler hep koyu gri (kullanıcı kararı 2026-12-25), kalem renginden bağımsız. */
export const AXES_COLOR = "#374151";
/** Eksenin kendi ızgarası: sayfanın kareli zemininden (#d1d5db, tahtada #94a3b8) daha açık. */
export const AXES_GRID_COLOR = "#e5e7eb";
/**
 * Tahtada ızgara koyulaşır: #e5e7eb, ilk sürümde tahtada görünmeyen kılavuz renginden (#d1d5db) de açıktı. Yine tahtanın
 * kılavuzundan (#94a3b8) açık kalır (kullanıcı isteği 2026-12-28).
 */
export const AXES_GRID_COLOR_BOARD = "#b8c2d0";
/** Tahtada ızgaranın kalınlığı (çizim birimi), sayfanın tahta kılavuzu gibi 2. */
export const AXES_GRID_WIDTH_BOARD = 2;

export type AxesStyle = {
    /** Eksen çizgisinin kalınlığı (çizim birimi; PC 2, tahta 3). */
    lineWidth: number;
    /** Akıllı tahta kipi: ızgara koyu ve kalın çizilir. */
    board?: boolean;
};

/** Sayı yazımı: eksi işareti gerçek "−" karakteriyle. */
function formatNumber(value: number): string {

    return value < 0 ? `\u2212${Math.abs(value)}` : String(value);

}

/**
 * Eksen takımını çizer: (isteğe bağlı) kendi ızgarası, x ve y eksenleri, artı uçlarında oklar, (isteğe bağlı) her
 * birimde çentik ve sayısı, "x", "y" ve "O". Yazılar ve oklar birimle orantılıdır, köşeden büyütünce birlikte büyür;
 * çizgi kalınlığı sabittir.
 */
export function drawCoordinateAxes(
    context: CanvasRenderingContext2D,
    axes: CoordinateAxes,
    style: AxesStyle
): void {

    const unit = axes.getUnit();
    const originX = axes.getOriginX();
    const originY = axes.getOriginY();
    const { left, right, up, down } = axes.getExtent();
    const xAxis = axes.getXAxis();
    const yAxis = axes.getYAxis();

    context.save();
    context.setLineDash([]);
    context.lineCap = "round";
    context.lineJoin = "round";

    if (axes.getShowGrid()) {
        context.strokeStyle = style.board ? AXES_GRID_COLOR_BOARD : AXES_GRID_COLOR;
        context.lineWidth = style.board ? AXES_GRID_WIDTH_BOARD : Math.max(1, style.lineWidth / 2);
        context.beginPath();

        for (const line of axes.gridLines()) {
            context.moveTo(line.x1, line.y1);
            context.lineTo(line.x2, line.y2);
        }

        context.stroke();
    }

    // Eksenler gizliyse yalnız ızgara kalır (sayılar ve yazılar da eksenle birlikte gizlenir).
    if (!axes.getShowAxes()) {
        context.restore();

        return;
    }

    context.strokeStyle = AXES_COLOR;
    context.fillStyle = AXES_COLOR;
    context.lineWidth = style.lineWidth;

    // Okun ucu çizginin ucundadır; çizgi okun içinde biter ki uç sivri kalsın. Eksenin iki ucunda da ok var
    // (kullanıcı isteği 2026-12-25); I. bölgede sol ve alt uç başlangıçtır, orada ok yok.
    const arrowLength = Math.max(unit * 0.24, style.lineWidth * 3);
    const arrowHalf = Math.max(unit * 0.1, style.lineWidth * 1.5);
    const leftArrow = left > 0;
    const downArrow = down > 0;

    context.beginPath();
    context.moveTo(xAxis.x1 + (leftArrow ? arrowLength / 2 : 0), xAxis.y);
    context.lineTo(xAxis.x2 - arrowLength / 2, xAxis.y);
    context.moveTo(yAxis.x, yAxis.y1 - (downArrow ? arrowLength / 2 : 0));
    context.lineTo(yAxis.x, yAxis.y2 + arrowLength / 2);

    // Çentikler (başlangıçta yok) sayılara aittir: sayılar gizliyken onlar da çizilmez (kullanıcı isteği 2026-12-28).
    if (axes.getShowNumbers()) {
        const tick = unit * 0.1;

        for (let index = -left; index <= right; index++) {
            if (index !== 0) {
                const x = originX + index * unit;
                context.moveTo(x, originY - tick);
                context.lineTo(x, originY + tick);
            }
        }

        for (let index = -down; index <= up; index++) {
            if (index !== 0) {
                const y = originY - index * unit;
                context.moveTo(originX - tick, y);
                context.lineTo(originX + tick, y);
            }
        }
    }

    context.stroke();

    context.beginPath();
    context.moveTo(xAxis.x2, xAxis.y);
    context.lineTo(xAxis.x2 - arrowLength, xAxis.y - arrowHalf);
    context.lineTo(xAxis.x2 - arrowLength, xAxis.y + arrowHalf);
    context.closePath();
    context.moveTo(yAxis.x, yAxis.y2);
    context.lineTo(yAxis.x - arrowHalf, yAxis.y2 + arrowLength);
    context.lineTo(yAxis.x + arrowHalf, yAxis.y2 + arrowLength);
    context.closePath();

    if (leftArrow) {
        context.moveTo(xAxis.x1, xAxis.y);
        context.lineTo(xAxis.x1 + arrowLength, xAxis.y - arrowHalf);
        context.lineTo(xAxis.x1 + arrowLength, xAxis.y + arrowHalf);
        context.closePath();
    }

    if (downArrow) {
        context.moveTo(yAxis.x, yAxis.y1);
        context.lineTo(yAxis.x - arrowHalf, yAxis.y1 - arrowLength);
        context.lineTo(yAxis.x + arrowHalf, yAxis.y1 - arrowLength);
        context.closePath();
    }

    context.fill();

    const numberSize = unit * 0.34;
    const labelSize = unit * 0.42;

    if (axes.getShowNumbers()) {
        context.font = `${numberSize}px ${TEXT_FONT_FAMILY}`;
        context.textAlign = "center";
        context.textBaseline = "top";

        for (let index = -left; index <= right; index++) {
            if (index !== 0) {
                context.fillText(formatNumber(index), originX + index * unit, originY + unit * 0.16);
            }
        }

        context.textAlign = "right";
        context.textBaseline = "middle";

        for (let index = -down; index <= up; index++) {
            if (index !== 0) {
                context.fillText(formatNumber(index), originX - unit * 0.16, originY - index * unit);
            }
        }
    }

    context.font = `italic ${labelSize}px ${TEXT_FONT_FAMILY}`;
    // x okun ucunun üstünde, y okun ucunun sağında: sayılarla çakışmaz.
    context.textAlign = "right";
    context.textBaseline = "bottom";
    context.fillText("x", xAxis.x2, originY - unit * 0.12);
    context.textAlign = "left";
    context.textBaseline = "top";
    context.fillText("y", originX + unit * 0.14, yAxis.y2);
    context.font = `${labelSize}px ${TEXT_FONT_FAMILY}`;
    context.textAlign = "right";
    context.textBaseline = "top";
    context.fillText("O", originX - unit * 0.1, originY + unit * 0.1);

    context.restore();

}
