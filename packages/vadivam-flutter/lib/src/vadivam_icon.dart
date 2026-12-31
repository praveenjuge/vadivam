import 'dart:math' as math;

import 'package:flutter/widgets.dart';

/// Path commands in [VadivamIconData.commands]. Each opcode is followed by its
/// absolute coordinates in the 24 by 24 view box.
// scripts/generators/flutter.mjs writes these opcodes.
abstract final class VadivamPathOp {
  /// `moveTo(x, y)`.
  static const double move = 0;

  /// `lineTo(x, y)`.
  static const double line = 1;

  /// `cubicTo(x1, y1, x2, y2, x, y)`.
  static const double cubic = 2;

  /// `quadraticBezierTo(x1, y1, x, y)`.
  static const double quad = 3;

  /// SVG arc: `rx, ry, rotation, largeArc, sweep, x, y`.
  static const double arc = 4;

  /// `close()`.
  static const double close = 5;
}

/// The second tone of a duotone icon, drawn under its lines.
@immutable
class VadivamIconTone {
  /// Creates a second tone from [VadivamPathOp] commands.
  const VadivamIconTone(this.commands,
      {required this.opacity, this.filled = false});

  /// Flat [VadivamPathOp] opcodes, each followed by its coordinates.
  final List<double> commands;

  /// How strongly the tone is drawn, from 0 to 1.
  final double opacity;

  /// Whether the tone is a filled shape rather than some of the icon's lines.
  final bool filled;

  static final Expando<Path> _paths = Expando<Path>();

  Path get _cachedPath => _paths[this] ??= _buildPath(commands);

  /// A copy of the tone's geometry as a Flutter [Path] in the 24 by 24 view
  /// box, safe to transform or extend.
  Path get path => Path.from(_cachedPath);
}

/// The geometry of one Vadivam icon in a 24 by 24 view box: stroked
/// centerlines for an outline or duotone icon, or even-odd filled shapes for a
/// solid one.
@immutable
class VadivamIconData {
  /// Creates icon data from [VadivamPathOp] commands.
  const VadivamIconData(this.name, this.commands, {this.filled = false, this.tone});

  /// The kebab-case icon name, such as `arrow-right`.
  final String name;

  /// Flat [VadivamPathOp] opcodes, each followed by its coordinates.
  final List<double> commands;

  /// Whether the path is filled by the even-odd rule, as solid icons are,
  /// rather than stroked.
  final bool filled;

  /// The second tone of a duotone icon. It is null in the other styles, and for
  /// the few duotone icons that are a single stroke.
  final VadivamIconTone? tone;

  static final Expando<Path> _paths = Expando<Path>();

  Path get _cachedPath => _paths[this] ??= (_buildPath(commands)
    ..fillType = filled ? PathFillType.evenOdd : PathFillType.nonZero);

  /// A copy of the icon geometry as a Flutter [Path] in the 24 by 24 view box,
  /// safe to transform or extend.
  Path get path => Path.from(_cachedPath);

  @override
  String toString() => 'VadivamIconData($name)';
}

Path _buildPath(List<double> commands) {
  final path = Path();
  var i = 0;
  while (i < commands.length) {
    final op = commands[i++];
    if (op == VadivamPathOp.move) {
      path.moveTo(commands[i++], commands[i++]);
    } else if (op == VadivamPathOp.line) {
      path.lineTo(commands[i++], commands[i++]);
    } else if (op == VadivamPathOp.cubic) {
      path.cubicTo(commands[i++], commands[i++], commands[i++], commands[i++],
          commands[i++], commands[i++]);
    } else if (op == VadivamPathOp.quad) {
      path.quadraticBezierTo(
          commands[i++], commands[i++], commands[i++], commands[i++]);
    } else if (op == VadivamPathOp.arc) {
      final radius = Radius.elliptical(commands[i++], commands[i++]);
      final rotation = commands[i++];
      final largeArc = commands[i++] == 1;
      final clockwise = commands[i++] == 1;
      path.arcToPoint(Offset(commands[i++], commands[i++]),
          radius: radius,
          rotation: rotation,
          largeArc: largeArc,
          clockwise: clockwise);
    } else if (op == VadivamPathOp.close) {
      path.close();
    } else {
      throw ArgumentError.value(op, 'commands', 'Unknown path opcode');
    }
  }
  return path;
}

/// Default stroke and second-tone settings for [VadivamIcon] widgets below it.
/// Size and color come from the surrounding [IconTheme].
class VadivamIconTheme extends InheritedWidget {
  /// Applies the settings to descendant icons.
  const VadivamIconTheme({
    super.key,
    this.strokeWidth,
    this.absoluteStrokeWidth,
    this.secondaryColor,
    this.secondaryOpacity,
    required super.child,
  });

  /// Stroke width in view-box units. Defaults to 2.
  final double? strokeWidth;

  /// Keeps the stroke [strokeWidth] logical pixels wide at every size.
  final bool? absoluteStrokeWidth;

  /// Color of the second tone of duotone icons. Defaults to the icon's color.
  final Color? secondaryColor;

  /// Opacity of the second tone of duotone icons, from 0 to 1.
  final double? secondaryOpacity;

  /// The closest theme, or null when there is none.
  static VadivamIconTheme? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<VadivamIconTheme>();

  @override
  bool updateShouldNotify(VadivamIconTheme oldWidget) =>
      strokeWidth != oldWidget.strokeWidth ||
      absoluteStrokeWidth != oldWidget.absoluteStrokeWidth ||
      secondaryColor != oldWidget.secondaryColor ||
      secondaryOpacity != oldWidget.secondaryOpacity;
}

/// Draws a Vadivam icon: an outline icon with round caps and joins, a solid
/// icon filled, or a duotone icon as an outline over a softer second tone.
/// Stroke settings don't apply to solid icons.
///
/// Size and color default to the surrounding [IconTheme], like [Icon]. Without
/// a [semanticLabel] the icon is excluded from the semantics tree.
class VadivamIcon extends StatelessWidget {
  /// Creates an icon widget for [icon].
  const VadivamIcon(
    this.icon, {
    super.key,
    this.size,
    this.color,
    this.strokeWidth,
    this.absoluteStrokeWidth,
    this.secondaryColor,
    this.secondaryOpacity,
    this.semanticLabel,
  });

  /// The icon to draw.
  final VadivamIconData icon;

  /// Width and height in logical pixels. Defaults to [IconThemeData.size], then 24.
  final double? size;

  /// Stroke or fill color. Defaults to [IconThemeData.color].
  final Color? color;

  /// Stroke width in view-box units. Defaults to 2.
  final double? strokeWidth;

  /// Keeps the stroke [strokeWidth] logical pixels wide at every size.
  final bool? absoluteStrokeWidth;

  /// Color of a duotone icon's second tone. Defaults to [color].
  final Color? secondaryColor;

  /// Opacity of a duotone icon's second tone, from 0 to 1. Defaults to 0.25 for
  /// a filled tone and 0.4 for softened lines.
  final double? secondaryOpacity;

  /// Accessible description announced by screen readers.
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final iconTheme = IconTheme.of(context);
    final vadivamTheme = VadivamIconTheme.maybeOf(context);
    final resolvedSize = size ?? iconTheme.size ?? 24;
    final opacity = iconTheme.opacity ?? 1;
    Color faded(Color color, double opacity) =>
        opacity == 1 ? color : color.withValues(alpha: color.a * opacity);
    final baseColor = color ?? iconTheme.color ?? const Color(0xFF000000);
    final resolvedColor = faded(baseColor, opacity);
    final tone = icon.tone;
    final toneColor = tone == null
        ? null
        : faded(
            secondaryColor ?? vadivamTheme?.secondaryColor ?? baseColor,
            opacity *
                (secondaryOpacity ??
                    vadivamTheme?.secondaryOpacity ??
                    tone.opacity));
    var stroke = strokeWidth ?? vadivamTheme?.strokeWidth ?? 2;
    if ((absoluteStrokeWidth ?? vadivamTheme?.absoluteStrokeWidth ?? false) &&
        resolvedSize > 0) {
      stroke = stroke * 24 / resolvedSize;
    }
    final painted = SizedBox.square(
      dimension: resolvedSize,
      child: CustomPaint(
        painter: _VadivamPainter(icon, resolvedColor, toneColor, stroke),
      ),
    );
    if (semanticLabel == null) return ExcludeSemantics(child: painted);
    return Semantics(label: semanticLabel, image: true, child: painted);
  }
}

class _VadivamPainter extends CustomPainter {
  _VadivamPainter(this.icon, this.color, this.toneColor, this.strokeWidth);

  final VadivamIconData icon;
  final Color color;
  final Color? toneColor;
  final double strokeWidth;

  @override
  void paint(Canvas canvas, Size size) {
    final scale = math.min(size.width, size.height) / 24;
    if (scale <= 0) return;
    canvas.scale(scale);
    final tone = icon.tone;
    if (tone != null) {
      canvas.drawPath(tone._cachedPath, _paint(toneColor!, tone.filled));
    }
    canvas.drawPath(icon._cachedPath, _paint(color, icon.filled));
  }

  Paint _paint(Color color, bool filled) {
    final paint = Paint()
      ..color = color
      ..isAntiAlias = true;
    if (!filled) {
      paint
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round;
    }
    return paint;
  }

  @override
  bool shouldRepaint(_VadivamPainter oldDelegate) =>
      !identical(oldDelegate.icon, icon) ||
      oldDelegate.color != color ||
      oldDelegate.toneColor != toneColor ||
      oldDelegate.strokeWidth != strokeWidth;
}
