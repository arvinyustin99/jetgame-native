// WebGL's numbers in Metal's words.
import Metal

enum WebGL {
  static func pixelFormat(_ format: Int) -> (format: MTLPixelFormat, bytes: Int) {
    switch format {
    case 0x8229, 0x1903, 0x1909, 0x1906: return (.r8Unorm, 1)
    case 0x822b: return (.rg8Unorm, 2)
    case 0x8058, 0x8051, 0x1908, 0x1907: return (.rgba8Unorm, 4)
    case 0x8c43, 0x8c41: return (.rgba8Unorm_srgb, 4)
    case 0x822d: return (.r16Float, 2)
    case 0x822f: return (.rg16Float, 4)
    case 0x881a, 0x881b: return (.rgba16Float, 8)
    case 0x822e: return (.r32Float, 4)
    case 0x8230: return (.rg32Float, 8)
    case 0x8814: return (.rgba32Float, 16)
    case 0x8232: return (.r8Uint, 1)
    case 0x8236: return (.r32Uint, 4)
    case 0x8c3a: return (.rg11b10Float, 4)
    case 0x81a5, 0x81a6, 0x8cac: return (.depth32Float, 4)
    case 0x88f0, 0x8cad: return (.depth32Float_stencil8, 8)
    default: fatalError("texture format 0x" + String(format, radix: 16))
    }
  }

  static func channels(_ format: Int) -> Int {
    switch format {
    case 0x1903, 0x8d94, 0x1906, 0x1909: return 1
    case 0x8227: return 2
    case 0x1907: return 3
    default: return 4
    }
  }

  static let unsignedByte = 0x1401, float = 0x1406, unsignedInt = 0x1405

  static func bytes(ofType type: Int) -> Int {
    switch type {
    case 0x1400, 0x1401: return 1
    case 0x1402, 0x1403, 0x140b: return 2
    default: return 4
    }
  }

  static func vertexFormat(type: Int, size: Int, isNormalized: Bool) -> MTLVertexFormat {
    let formats: [MTLVertexFormat]
    switch (type, isNormalized) {
    case (0x1406, _): formats = [.float, .float2, .float3, .float4]
    case (0x140b, _): formats = [.half, .half2, .half3, .half4]
    case (0x1401, true): formats = [.ucharNormalized, .uchar2Normalized, .uchar3Normalized, .uchar4Normalized]
    case (0x1401, false): formats = [.uchar, .uchar2, .uchar3, .uchar4]
    case (0x1400, true): formats = [.charNormalized, .char2Normalized, .char3Normalized, .char4Normalized]
    case (0x1400, false): formats = [.char, .char2, .char3, .char4]
    case (0x1403, true): formats = [.ushortNormalized, .ushort2Normalized, .ushort3Normalized, .ushort4Normalized]
    case (0x1403, false): formats = [.ushort, .ushort2, .ushort3, .ushort4]
    case (0x1402, true): formats = [.shortNormalized, .short2Normalized, .short3Normalized, .short4Normalized]
    case (0x1402, false): formats = [.short, .short2, .short3, .short4]
    default: formats = [.uint, .uint2, .uint3, .uint4]
    }
    return formats[size - 1]
  }

  static func blendFactor(_ factor: Int) -> MTLBlendFactor {
    switch factor {
    case 0: return .zero
    case 1: return .one
    case 0x300: return .sourceColor
    case 0x301: return .oneMinusSourceColor
    case 0x302: return .sourceAlpha
    case 0x303: return .oneMinusSourceAlpha
    case 0x304: return .destinationAlpha
    case 0x305: return .oneMinusDestinationAlpha
    case 0x306: return .destinationColor
    case 0x307: return .oneMinusDestinationColor
    default: return .sourceAlphaSaturated
    }
  }

  static func blendOperation(_ operation: Int) -> MTLBlendOperation {
    switch operation {
    case 0x800a: return .subtract
    case 0x800b: return .reverseSubtract
    case 0x8007: return .min
    case 0x8008: return .max
    default: return .add
    }
  }

  static func stencilOperation(_ operation: Int) -> MTLStencilOperation {
    switch operation {
    case 0: return .zero
    case 0x1e01: return .replace
    case 0x1e02: return .incrementClamp
    case 0x1e03: return .decrementClamp
    case 0x150a: return .invert
    case 0x8507: return .incrementWrap
    case 0x8508: return .decrementWrap
    default: return .keep
    }
  }

  static func comparison(_ function: Int) -> MTLCompareFunction { MTLCompareFunction(rawValue: UInt(function - 0x200))! }

  static func primitive(_ mode: Int) -> MTLPrimitiveType {
    switch mode {
    case 0: return .point
    case 1: return .line
    case 3: return .lineStrip
    case 4: return .triangle
    default: return .triangleStrip
    }
  }

  struct ClearMask: OptionSet {
    let rawValue: Int
    static let depth = ClearMask(rawValue: 0x100), stencil = ClearMask(rawValue: 0x400), color = ClearMask(rawValue: 0x4000)
  }
}
